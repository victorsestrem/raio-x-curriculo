import { describe, expect, it } from 'vitest';
import type { DocxLayout, PdfPageSignals, ReadDocument } from './document';
import { checkColumns, checkImages, checkPages, checkTables } from './layout-checks';

const TEXT = ['Fulana de Tal', 'Analista de Dados', 'Experiência com painéis de vendas e SQL'];
const page: PdfPageSignals = { characters: 900, twoColumns: false, hasImage: false };

const pdf = (pages: readonly PdfPageSignals[], lines: readonly string[] = TEXT): ReadDocument => ({
  lines,
  layout: { kind: 'pdf', pages },
});
const docx = (signals: Partial<DocxLayout> = {}): ReadDocument => ({
  lines: TEXT,
  layout: { kind: 'docx', tableCount: 0, columnTableCount: 0, imageCount: 0, ...signals },
});

describe('checkColumns', () => {
  it('is fine with one column', () => {
    expect(checkColumns(pdf([page, page]))).toMatchObject({ status: 'ok', code: 'one-column' });
  });

  it('reports the pages with two columns', () => {
    expect(checkColumns(pdf([{ ...page, twoColumns: true }, page]))).toMatchObject({
      status: 'problem',
      code: 'two-column-pages',
      count: 1,
    });
  });

  it('says it did not measure a page with too much on it', () => {
    expect(checkColumns(pdf([page, { characters: 900, hasImage: false }]))).toMatchObject({
      status: 'not-applicable',
      code: 'columns-not-measured',
    });
  });

  it('reports columns made with a Word table', () => {
    expect(checkColumns(docx({ tableCount: 1, columnTableCount: 1 }))).toMatchObject({
      status: 'problem',
      code: 'column-table',
    });
  });

  it('never says "ok" for a Word file, whose page columns it cannot see', () => {
    expect(checkColumns(docx()).status).toBe('not-applicable');
  });
});

describe('checkTables', () => {
  it('is fine without tables', () => {
    expect(checkTables(docx())).toMatchObject({ status: 'ok', code: 'no-table' });
  });

  it('warns about tables, with how many', () => {
    expect(checkTables(docx({ tableCount: 2 }))).toMatchObject({ status: 'warning', count: 2 });
  });

  it('does not apply to a PDF', () => {
    expect(checkTables(pdf([page])).status).toBe('not-applicable');
  });
});

describe('checkImages', () => {
  it('is fine without images', () => {
    expect(checkImages(pdf([page]))).toMatchObject({ status: 'ok', code: 'no-image' });
    expect(checkImages(docx())).toMatchObject({ status: 'ok', code: 'no-image' });
  });

  it('warns about a picture in a resume with text', () => {
    expect(checkImages(pdf([{ ...page, hasImage: true }, page]))).toMatchObject({
      status: 'warning',
      code: 'has-image',
      count: 1,
    });
    expect(checkImages(docx({ imageCount: 1 }))).toMatchObject({ code: 'has-image', count: 1 });
  });

  it('reports a page that is only an image', () => {
    const scan = { characters: 0, twoColumns: false, hasImage: true };
    expect(checkImages(pdf([page, scan]))).toMatchObject({
      status: 'problem',
      code: 'image-page',
      count: 1,
    });
  });

  it('only warns about a page with a few words and a logo', () => {
    const lastPage = { characters: 18, twoColumns: false, hasImage: true };
    expect(checkImages(pdf([page, lastPage]))).toMatchObject({
      status: 'warning',
      code: 'sparse-image-page',
      count: 1,
    });
  });

  it('reports a file with no text at all, even when no image was found', () => {
    const outlined = { characters: 0, twoColumns: false };
    expect(checkImages(pdf([outlined], []))).toMatchObject({
      status: 'problem',
      code: 'image-only-file',
    });
  });

  it('warns about a page with neither text nor image', () => {
    const blank = { characters: 0, twoColumns: false, hasImage: false };
    expect(checkImages(pdf([page, blank]))).toMatchObject({ code: 'textless-page', count: 1 });
  });

  it('says it did not look when there was no time to', () => {
    const unseen = { characters: 900, twoColumns: false };
    expect(checkImages(pdf([page, unseen]))).toMatchObject({
      status: 'not-applicable',
      code: 'images-not-measured',
    });
  });
});

describe('checkPages', () => {
  it('is fine with up to two pages', () => {
    expect(checkPages(pdf([page, page]))).toMatchObject({ status: 'ok', count: 2 });
  });

  it('warns from the third page on', () => {
    expect(checkPages(pdf([page, page, page]))).toMatchObject({ status: 'warning', count: 3 });
  });

  it('does not apply to a Word file', () => {
    expect(checkPages(docx()).status).toBe('not-applicable');
  });
});
