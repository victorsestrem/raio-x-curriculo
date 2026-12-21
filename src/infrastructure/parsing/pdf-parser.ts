import type * as Pdfjs from 'pdfjs-dist';
import type { PdfPageSignals, ReadDocument } from '../../domain/ats/document';
import { countTextCharacters } from '../../domain/resume/text';
import {
  ResumeParseError,
  type ParseLimits,
  type ResumeParser,
} from '../../application/ports/resume-parser';
import { withDeadline } from './deadline';
import { hasTwoColumns } from './pdf-columns';
import { runsToLines } from './pdf-lines';

/** The part of pdf.js this adapter uses. The browser and the Node (legacy) builds both fit it. */
export type PdfjsLib = Pick<typeof Pdfjs, 'getDocument' | 'OPS'>;
type PdfWorker = InstanceType<typeof Pdfjs.PDFWorker>;
/** A text run of `getTextContent`, taken from the public API (pdf.js does not export the name). */
type TextItem = Extract<
  Awaited<ReturnType<Pdfjs.PDFPageProxy['getTextContent']>>['items'][number],
  { readonly str: string }
>;

/**
 * Looking for images makes pdf.js decode them, so it is bounded on its own: it runs after all the
 * text is in hand, for a fraction of the read's time limit, and never decodes a picture much larger
 * than a full page scanned at 300 dpi. When time runs out the read still succeeds, without the
 * image signal for the pages that were left.
 */
const IMAGE_SCAN_SHARE = 0.3;
const MAX_IMAGE_PIXELS = 16_000_000;
/** Smaller than this (64 × 64) is an icon or a line, not a picture that could hold text. */
const MIN_IMAGE_PIXELS = 4_096;

/**
 * PDF adapter. pdf.js is loaded only when a PDF arrives (it is the heaviest part of the app), and
 * parses the file in its own Web Worker, served by this site (CSP `worker-src 'self'`). The worker
 * is terminated as soon as the read ends or the time limit runs out.
 */
export function createPdfParser(): ResumeParser {
  return {
    kind: 'pdf',
    async extractText(bytes: ArrayBuffer, limits: ParseLimits): Promise<ReadDocument> {
      const pdfjs = await import('pdfjs-dist');
      const port = new Worker(new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url), {
        type: 'module',
      });
      try {
        return await readPdf(pdfjs, bytes, limits, pdfjs.PDFWorker.create({ port }));
      } finally {
        port.terminate();
      }
    },
  };
}

/**
 * Reads the text of every page, with the page and time limits. Without `worker`, pdf.js picks its
 * own (in Node, the tests, it runs in the same thread).
 */
export async function readPdf(
  pdfjs: PdfjsLib,
  bytes: ArrayBuffer,
  limits: ParseLimits,
  worker?: PdfWorker,
): Promise<ReadDocument> {
  const task = pdfjs.getDocument({
    data: new Uint8Array(bytes),
    ...(worker && { worker }),
    // The file is untrusted: no fonts loaded into the page and nothing fetched. The worker does not
    // inherit the page's CSP meta tag; what keeps it offline is that no URL is ever passed to pdf.js.
    // Text extraction needs neither fonts nor fetching. (pdf.js 6 has no eval option to turn off.)
    disableFontFace: true,
    useSystemFonts: false,
    useWorkerFetch: false,
    disableAutoFetch: true,
    disableStream: true,
    maxImageSize: MAX_IMAGE_PIXELS,
    verbosity: 0,
  });
  const stop = () => {
    void task.destroy();
    worker?.destroy();
  };

  try {
    return await withDeadline(readPages(pdfjs, task.promise, limits), limits.timeoutMs, stop);
  } catch (error) {
    throw error instanceof ResumeParseError
      ? error
      : new ResumeParseError('unreadable', { cause: error });
  } finally {
    stop();
  }
}

async function readPages(
  pdfjs: PdfjsLib,
  loading: Promise<Pdfjs.PDFDocumentProxy>,
  limits: ParseLimits,
): Promise<ReadDocument> {
  const startedAt = performance.now();
  const document = await loading;
  if (document.numPages > limits.maxPages) throw new ResumeParseError('too-many-pages');

  const lines: string[] = [];
  const pages: PdfPageSignals[] = [];
  for (let number = 1; number <= document.numPages; number++) {
    const page = await document.getPage(number);
    const { items } = await page.getTextContent();
    const runs = items.filter((item): item is TextItem => 'str' in item);
    const pageLines = runsToLines(runs);
    for (const line of pageLines) lines.push(line);
    const twoColumns = hasTwoColumns(runs);
    pages.push({
      characters: countTextCharacters(pageLines),
      ...(twoColumns !== undefined && { twoColumns }),
    });
    page.cleanup();
  }

  const timeLeft = limits.timeoutMs - (performance.now() - startedAt);
  const images = await findImages(pdfjs, document, timeLeft * IMAGE_SCAN_SHARE);
  return {
    lines,
    layout: {
      kind: 'pdf',
      pages: pages.map((page, index) => {
        const hasImage = images[index];
        return { ...page, ...(hasImage !== undefined && { hasImage }) };
      }),
    },
  };
}

/** Whether each page draws an image, for as many pages as fit in `budgetMs`. Never rejects. */
async function findImages(
  pdfjs: PdfjsLib,
  document: Pdfjs.PDFDocumentProxy,
  budgetMs: number,
): Promise<readonly boolean[]> {
  const found: boolean[] = [];
  let stopped = false;
  const scan = async () => {
    for (let number = 1; number <= document.numPages && !stopped; number++) {
      const page = await document.getPage(number);
      const { fnArray, argsArray } = await page.getOperatorList({ annotationMode: 0 });
      found.push(drawsImage(pdfjs.OPS, fnArray, argsArray));
      page.cleanup();
    }
  };
  try {
    await withDeadline(scan(), budgetMs, () => {
      stopped = true;
    });
  } catch {
    // Out of time, or a page pdf.js cannot draw: the text was read, so the resume still counts.
  }
  return [...found];
}

function drawsImage(
  ops: PdfjsLib['OPS'],
  operators: readonly number[],
  operands: readonly unknown[],
): boolean {
  const otherImages = new Set([
    ops.paintInlineImageXObject,
    ops.paintInlineImageXObjectGroup,
    ops.paintImageXObjectRepeat,
    ops.paintImageMaskXObject,
    ops.paintImageMaskXObjectGroup,
    ops.paintImageMaskXObjectRepeat,
  ]);
  return operators.some((operator, index) => {
    // Its operands are [id, width, height].
    if (operator === ops.paintImageXObject) return pixels(operands[index]) >= MIN_IMAGE_PIXELS;
    return otherImages.has(operator);
  });
}

function pixels(operands: unknown): number {
  const [, width, height] = Array.isArray(operands) ? (operands as unknown[]) : [];
  return typeof width === 'number' && typeof height === 'number' ? width * height : 0;
}
