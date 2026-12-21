import { describe, expect, it, vi } from 'vitest';
import { readPdf, type PdfjsLib } from './pdf-parser';

const LIMITS = { maxPages: 10, timeoutMs: 10_000 };

const OPS = { showText: 44, paintImageXObject: 85, paintImageMaskXObject: 83 };
interface Drawing {
  readonly fnArray: number[];
  readonly argsArray: unknown[];
}
const NOTHING: Drawing = { fnArray: [OPS.showText], argsArray: [[]] };

/** A pdf.js stand-in whose document has `numPages` pages with one line of text each. */
function fakePdfjs(
  numPages: number,
  draw: () => Promise<Drawing> = () => Promise.resolve(NOTHING),
) {
  const destroy = vi.fn(() => Promise.resolve());
  const getPage = vi.fn((number: number) =>
    Promise.resolve({
      getTextContent: () =>
        Promise.resolve({ items: [{ str: `Página ${String(number)}`, hasEOL: true }] }),
      getOperatorList: draw,
      cleanup: vi.fn(),
    }),
  );
  const pdfjs = {
    OPS,
    getDocument: vi.fn(() => ({ promise: Promise.resolve({ numPages, getPage }), destroy })),
  } as unknown as PdfjsLib;
  return { pdfjs, destroy, getPage };
}

describe('readPdf', () => {
  it('reads every page in order', async () => {
    const { pdfjs, destroy } = fakePdfjs(2);
    await expect(readPdf(pdfjs, new ArrayBuffer(8), LIMITS)).resolves.toEqual({
      lines: ['Página 1', 'Página 2'],
      layout: {
        kind: 'pdf',
        pages: [
          { characters: 7, twoColumns: false, hasImage: false },
          { characters: 7, twoColumns: false, hasImage: false },
        ],
      },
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

  const hasImage = async (draw: () => Promise<Drawing>, limits = LIMITS) => {
    const { layout } = await readPdf(fakePdfjs(1, draw).pdfjs, new ArrayBuffer(8), limits);
    return layout.kind === 'pdf' ? layout.pages[0]?.hasImage : undefined;
  };
  const drawing =
    (operator: number, ...operands: unknown[]) =>
    () =>
      Promise.resolve({ fnArray: [operator], argsArray: [operands] });

  it('finds images, but not icons', async () => {
    expect(await hasImage(drawing(OPS.paintImageXObject, 'img_1', 600, 800))).toBe(true);
    expect(await hasImage(drawing(OPS.paintImageMaskXObject, {}))).toBe(true);
    expect(await hasImage(drawing(OPS.paintImageXObject, 'img_1', 16, 16))).toBe(false);
  });

  it('still reads the text when the image search fails or runs out of time', async () => {
    expect(await hasImage(() => Promise.reject(new Error('bad image')))).toBeUndefined();
    const never = () => new Promise<Drawing>(() => undefined);
    expect(await hasImage(never, { maxPages: 10, timeoutMs: 60 })).toBeUndefined();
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
