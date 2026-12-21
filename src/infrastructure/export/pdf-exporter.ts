import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import type { DocumentExporter } from '../../application/ports/document-exporter';
import {
  keepsWithNext,
  type DocumentBlock,
  type ResumeDocument,
} from '../../domain/export/resume-document';
import { readFontCoverage } from './font-coverage';
import { BLOCK_STYLES, BULLET, LINE_HEIGHT, PAGE_MARGIN, PAGE_SIZES } from './layout';

/**
 * PDF adapter. pdfmake and the font are loaded only when a PDF is asked for. The font comes inside
 * a script of this site, not from a URL: the page's CSP lets nothing be fetched. Its glyphs go into
 * the file, so the text is real text and looks the same everywhere.
 */
export function createPdfExporter(): DocumentExporter {
  return {
    kind: 'pdf',
    async draw(document) {
      const [{ default: pdfMake }, fonts] = await Promise.all([
        import('pdfmake/build/pdfmake'),
        import('./pdf-fonts'),
      ]);
      pdfMake.addVirtualFileSystem({ 'regular.ttf': fonts.regular, 'bold.ttf': fonts.bold });
      pdfMake.addFonts({ [FONT]: { normal: 'regular.ttf', bold: 'bold.ttf' } });
      // Nothing in a resume is a link to load; this makes sure of it.
      pdfMake.setUrlAccessPolicy(() => false);

      const { blocks, missing } = keepDrawable(document.blocks, fonts.regular);
      const buffer = await pdfMake.createPdf(toDefinition({ ...document, blocks })).getBuffer();
      return { bytes: new Uint8Array(buffer), missingCharacters: missing };
    },
  };
}

const FONT = 'Roboto';
/** The width of "• " at the size of the text, so the lines below the first align with its words. */
const HANGING = 6.5;

function toDefinition({ title, language, pageSize, blocks }: ResumeDocument): TDocumentDefinitions {
  const [width, height] = PAGE_SIZES[pageSize];
  return {
    pageSize: { width, height },
    pageMargins: PAGE_MARGIN,
    language,
    ...(title && { info: { title, author: title } }),
    defaultStyle: { font: FONT, lineHeight: LINE_HEIGHT },
    content: groupBlocks(blocks).map((group): Content => {
      const contents = group.map((block) => toContent(block, width - 2 * PAGE_MARGIN));
      return contents.length === 1 ? contents : { stack: contents, unbreakable: true };
    }),
  };
}

/** A title and what comes right below it, which must be on the same page, make one group. */
function groupBlocks(blocks: readonly DocumentBlock[]): DocumentBlock[][] {
  const groups: DocumentBlock[][] = [];
  blocks.forEach((block, index) => {
    const group = index > 0 && keepsWithNext(blocks, index - 1) ? groups.at(-1) : undefined;
    if (group) group.push(block);
    else groups.push([block]);
  });
  return groups;
}

/** Every text is a plain string: pdfmake has no markup inside one, so "<b>" is just "<b>". */
function toContent({ kind, text }: DocumentBlock, lineWidth: number): Content {
  const { size, bold = false, color = '000000', before, after } = BLOCK_STYLES[kind];
  const style = { fontSize: size, bold, color: `#${color}` };
  if (kind === 'section') {
    const rule = { type: 'line', x1: 0, y1: 0, x2: lineWidth, y2: 0, lineWidth: 0.6 } as const;
    return [
      { text, ...style, margin: [0, before, 0, 1] },
      { canvas: [rule], margin: [0, 0, 0, after] },
    ];
  }
  if (kind !== 'bullet') return { text, ...style, margin: [0, before, 0, after] };
  // A real "•" in the text: pdfmake's own lists draw a circle, which nobody can copy or read.
  return {
    text: `${BULLET} ${text}`,
    ...style,
    margin: [HANGING, before, 0, after],
    leadingIndent: -HANGING,
  };
}

/** Takes out the characters the font does not have and lists them, so the user can be told. */
function keepDrawable(blocks: readonly DocumentBlock[], fontBase64: string) {
  const canDraw = readFontCoverage(Uint8Array.from(atob(fontBase64), (c) => c.charCodeAt(0)));
  const missing = new Set<string>();
  const kept = blocks.map(({ kind, text }) => {
    let drawable = '';
    for (const character of text) {
      if (canDraw(character.codePointAt(0) ?? 0)) drawable += character;
      // Joiners and variants only change the character before them: not worth a word to the user.
      else if (!/[\p{M}\p{Cf}]/u.test(character)) missing.add(character);
    }
    return { kind, text: drawable.replace(/\s+/g, ' ').trim() };
  });
  return { blocks: kept.filter(({ text }) => text !== ''), missing: [...missing] };
}
