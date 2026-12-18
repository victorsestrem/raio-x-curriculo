import type * as Pdfjs from 'pdfjs-dist';
import {
  ResumeParseError,
  type ExtractedText,
  type ParseLimits,
  type ResumeParser,
} from '../../application/ports/resume-parser';
import { withDeadline } from './deadline';
import { runsToLines } from './pdf-lines';

/** The part of pdf.js this adapter uses. The browser and the Node (legacy) builds both fit it. */
export type PdfjsLib = Pick<typeof Pdfjs, 'getDocument'>;
type PdfWorker = InstanceType<typeof Pdfjs.PDFWorker>;
/** A text run of `getTextContent`, taken from the public API (pdf.js does not export the name). */
type TextItem = Extract<
  Awaited<ReturnType<Pdfjs.PDFPageProxy['getTextContent']>>['items'][number],
  { readonly str: string }
>;

/**
 * PDF adapter. pdf.js is loaded only when a PDF arrives (it is the heaviest part of the app), and
 * parses the file in its own Web Worker, served by this site (CSP `worker-src 'self'`). The worker
 * is terminated as soon as the read ends or the time limit runs out.
 */
export function createPdfParser(): ResumeParser {
  return {
    kind: 'pdf',
    async extractText(bytes: ArrayBuffer, limits: ParseLimits): Promise<ExtractedText> {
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
): Promise<ExtractedText> {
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
    verbosity: 0,
  });
  const stop = () => {
    void task.destroy();
    worker?.destroy();
  };

  try {
    return await withDeadline(readPages(task.promise, limits), limits.timeoutMs, stop);
  } catch (error) {
    throw error instanceof ResumeParseError
      ? error
      : new ResumeParseError('unreadable', { cause: error });
  } finally {
    stop();
  }
}

async function readPages(
  loading: Promise<Pdfjs.PDFDocumentProxy>,
  limits: ParseLimits,
): Promise<ExtractedText> {
  const document = await loading;
  if (document.numPages > limits.maxPages) throw new ResumeParseError('too-many-pages');

  const lines: string[] = [];
  for (let number = 1; number <= document.numPages; number++) {
    const page = await document.getPage(number);
    const { items } = await page.getTextContent();
    lines.push(...runsToLines(items.filter((item): item is TextItem => 'str' in item)));
    page.cleanup();
  }
  return { lines, pageCount: document.numPages };
}
