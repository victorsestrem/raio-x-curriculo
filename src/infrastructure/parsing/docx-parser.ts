import type { DocxLayout, ReadDocument } from '../../domain/ats/document';
import {
  ResumeParseError,
  type ParseLimits,
  type ResumeParser,
} from '../../application/ports/resume-parser';
import { withDeadline } from './deadline';
import type { DocxWorkerReply } from './docx.worker';

/**
 * Word (.docx) adapter. mammoth unzips and reads the document inside a Web Worker of our own, so a
 * slow or malicious file never blocks the page and can be stopped when the time limit runs out.
 */
export function createDocxParser(
  createWorker: () => Worker = () =>
    new Worker(new URL('./docx.worker.ts', import.meta.url), { type: 'module' }),
): ResumeParser {
  return {
    kind: 'docx',
    async extractText(bytes: ArrayBuffer, limits: ParseLimits): Promise<ReadDocument> {
      const worker = createWorker();
      const reply = new Promise<string>((resolve, reject) => {
        worker.onmessage = ({ data }: MessageEvent<DocxWorkerReply>) => {
          if (data.ok) resolve(data.html);
          else reject(new ResumeParseError('unreadable'));
        };
        worker.onerror = (event) => {
          event.preventDefault();
          reject(new ResumeParseError('unreadable'));
        };
      });
      worker.postMessage(bytes, [bytes]);
      try {
        const html = await withDeadline(reply, limits.timeoutMs, () => worker.terminate());
        return readDocxHtml(html);
      } finally {
        worker.terminate();
      }
    },
  };
}

/** The text and the layout signals in mammoth's HTML. */
export function readDocxHtml(html: string): ReadDocument {
  return { lines: docxHtmlToLines(html), layout: docxHtmlToLayout(html) };
}

/** Cells side by side with this many lines each are columns of a page, not a table of data. */
const MIN_COLUMN_LINES = 3;

/**
 * Counts tables and images in one pass over the tags. mammoth escapes "<" in text, so a tag found
 * here is a tag. A table inside a table is counted on its own, and its lines belong to it.
 */
export function docxHtmlToLayout(html: string): DocxLayout {
  let tableCount = 0;
  let columnTableCount = 0;
  let imageCount = 0;
  const open: { cellLines: number; longCells: number; isColumns: boolean }[] = [];

  for (const [, slash, name] of html.matchAll(/<(\/?)(table|tr|td|th|p|h[1-6]|li|img)\b/g)) {
    const table = open.at(-1);
    if (name === 'img') {
      imageCount++;
    } else if (name === 'table' && !slash) {
      tableCount++;
      open.push({ cellLines: 0, longCells: 0, isColumns: false });
    } else if (!table) {
      continue;
    } else if (name === 'table') {
      if (table.isColumns) columnTableCount++;
      open.pop();
    } else if (name === 'tr') {
      table.longCells = 0;
    } else if (name === 'td' || name === 'th') {
      if (slash && table.cellLines >= MIN_COLUMN_LINES) table.longCells++;
      if (table.longCells >= 2) table.isColumns = true;
      table.cellLines = 0;
    } else if (!slash) {
      table.cellLines++;
    }
  }
  return { kind: 'docx', tableCount, columnTableCount, imageCount };
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

/**
 * Turns mammoth's HTML into lines: one per paragraph, heading, list item and table cell, with list
 * items marked "• ". mammoth writes simple, well-formed HTML (p, h1–h6, ul/ol/li, table, strong,
 * em, a, br), so tags are cut by pattern; the text is never put into a page as HTML.
 */
export function docxHtmlToLines(html: string): string[] {
  return html
    .replace(/<li\b[^>]*>/gi, '\n• ')
    .replace(/<\/(?:p|h[1-6]|li|td|th|tr)>|<br\s*\/?>/gi, '\n')
    .split(/<[^>]*>/)
    .join('')
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => decodeEntity(entity, code))
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line !== '' && line !== '•');
}

function decodeEntity(entity: string, code: string): string {
  if (code.startsWith('#')) {
    const point =
      code[1]?.toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return Number.isInteger(point) && point > 0 && point <= 0x10ffff
      ? String.fromCodePoint(point)
      : '';
  }
  return ENTITIES[code.toLowerCase()] ?? entity;
}
