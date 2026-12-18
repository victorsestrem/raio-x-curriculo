import { describe, expect, it, vi } from 'vitest';
import { readPdf, type PdfjsLib } from './pdf-parser';

const LIMITS = { maxPages: 10, timeoutMs: 10_000 };

/** A pdf.js stand-in whose document has `numPages` pages with one line of text each. */
function fakePdfjs(numPages: number) {
  const destroy = vi.fn(() => Promise.resolve());
  const getPage = vi.fn((number: number) =>
    Promise.resolve({
      getTextContent: () =>
        Promise.resolve({ items: [{ str: `Página ${String(number)}`, hasEOL: true }] }),
      cleanup: vi.fn(),
    }),
  );
  const pdfjs = {
    getDocument: vi.fn(() => ({ promise: Promise.resolve({ numPages, getPage }), destroy })),
  } as unknown as PdfjsLib;
  return { pdfjs, destroy, getPage };
}

describe('readPdf', () => {
  it('reads every page in order', async () => {
    const { pdfjs, destroy } = fakePdfjs(2);
    await expect(readPdf(pdfjs, new ArrayBuffer(8), LIMITS)).resolves.toEqual({
      lines: ['Página 1', 'Página 2'],
      pageCount: 2,
    });
    expect(destroy).toHaveBeenCalled();
  });

  it('refuses a PDF over the page limit without reading its pages', async () => {
    const { pdfjs, destroy, getPage } = fakePdfjs(11);
    await expect(readPdf(pdfjs, new ArrayBuffer(8), LIMITS)).rejects.toMatchObject({
      code: 'too-many-pages',
    });
    expect(getPage).not.toHaveBeenCalled();
    expect(destroy).toHaveBeenCalled();
  });

  it('turns an unknown pdf.js failure into "unreadable"', async () => {
    const pdfjs = {
      getDocument: () => ({
        promise: Promise.reject(new Error('Invalid PDF structure')),
        destroy: () => Promise.resolve(),
      }),
    } as unknown as PdfjsLib;
    await expect(readPdf(pdfjs, new ArrayBuffer(8), LIMITS)).rejects.toMatchObject({
      code: 'unreadable',
    });
  });
});
