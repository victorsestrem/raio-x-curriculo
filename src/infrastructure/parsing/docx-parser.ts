import {
  ResumeParseError,
  type ExtractedText,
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
    async extractText(bytes: ArrayBuffer, limits: ParseLimits): Promise<ExtractedText> {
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
        return { lines: docxHtmlToLines(html) };
      } finally {
        worker.terminate();
      }
    },
  };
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
