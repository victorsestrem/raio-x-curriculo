import type * as Docx from 'docx';
import { whenLoaded, type DocumentExporter } from '../../application/ports/document-exporter';
import {
  keepsWithNext,
  type DocumentBlock,
  type ResumeDocument,
} from '../../domain/export/resume-document';
import {
  BLOCK_STYLES,
  BULLET,
  BULLET_INDENT,
  LINE_HEIGHT,
  PAGE_MARGIN,
  PAGE_SIZES,
} from './layout';

/** On every computer with Word; elsewhere it is replaced by one with the same widths. */
const FONT = 'Arial';
const BULLETS = 'resume-bullets';

/** Word measures text in half points, space in twentieths of a point, lines in 240ths. */
const halfPoints = (points: number) => points * 2;
const twips = (points: number) => Math.round(points * 20);

/** Word (.docx) adapter. The library is loaded only when a Word file is asked for. */
export function createDocxExporter(): DocumentExporter {
  return {
    kind: 'docx',
    async draw(document) {
      const docx = await whenLoaded(import('docx'));
      const bytes = await docx.Packer.toArrayBuffer(toWordDocument(docx, document));
      // Word picks another font for the characters this one does not have.
      return { bytes: new Uint8Array(bytes), missingCharacters: [] };
    },
  };
}

function toWordDocument(docx: typeof Docx, document: ResumeDocument): Docx.Document {
  const [width, height] = PAGE_SIZES[document.pageSize];
  const margin = twips(PAGE_MARGIN);
  const { title = '', blocks } = document;
  return new docx.Document({
    title,
    creator: title,
    lastModifiedBy: title,
    description: '',
    styles: {
      default: {
        document: {
          run: {
            font: FONT,
            size: halfPoints(BLOCK_STYLES.paragraph.size),
            language: { value: document.language },
          },
          paragraph: { spacing: { line: Math.round(240 * LINE_HEIGHT) } },
        },
        title: headingStyle('name'),
        heading1: headingStyle('section'),
        heading2: headingStyle('entry'),
      },
    },
    numbering: {
      config: [
        {
          reference: BULLETS,
          levels: [
            {
              level: 0,
              format: docx.LevelFormat.BULLET,
              text: BULLET,
              style: {
                paragraph: {
                  indent: { left: twips(BULLET_INDENT), hanging: twips(BULLET_INDENT) },
                },
              },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: twips(width), height: twips(height) },
            margin: { top: margin, bottom: margin, left: margin, right: margin },
          },
        },
        children: blocks.map((block, index) =>
          toParagraph(docx, block, keepsWithNext(blocks, index)),
        ),
      },
    ],
  });
}

function headingStyle(kind: 'name' | 'section' | 'entry') {
  const { size, before, after } = BLOCK_STYLES[kind];
  return {
    run: { font: FONT, size: halfPoints(size), bold: true, color: '000000' },
    paragraph: { spacing: { before: twips(before), after: twips(after) } },
  };
}

/** The titles use Word's own heading styles, which is how a reader tells a section from text. */
function toParagraph(docx: typeof Docx, { kind, text }: DocumentBlock, keepNext: boolean) {
  const { size, color, bold, before, after } = BLOCK_STYLES[kind];
  const headings: Partial<Record<DocumentBlock['kind'], Docx.IParagraphOptions['heading']>> = {
    name: docx.HeadingLevel.TITLE,
    section: docx.HeadingLevel.HEADING_1,
    entry: docx.HeadingLevel.HEADING_2,
  };
  const heading = headings[kind];
  return new docx.Paragraph({
    keepNext,
    ...(heading && { heading }),
    ...(kind === 'section' && { thematicBreak: true }),
    ...(kind === 'bullet' && { numbering: { reference: BULLETS, level: 0 } }),
    spacing: { before: twips(before), after: twips(after) },
    children: [
      new docx.TextRun({
        text,
        size: halfPoints(size),
        ...(bold && { bold }),
        ...(color && { color }),
      }),
    ],
  });
}
