import type { ReadDocument } from './document';
import type { Finding } from './finding';
import { hasReadableText, MIN_TEXT_CHARACTERS } from '../resume/text';

/** Two columns: readers that go left to right across the page mix the two sides. */
export function checkColumns({ lines, layout }: ReadDocument): Finding {
  const check = 'columns';
  if (layout.kind === 'docx') {
    // Columns set in Word's page layout do not reach us; only the ones made with a table do.
    return layout.columnTableCount > 0
      ? { check, status: 'problem', code: 'column-table', count: layout.columnTableCount }
      : { check, status: 'not-applicable', code: 'columns-not-visible' };
  }
  if (!hasReadableText(lines)) return { check, status: 'not-applicable', code: 'no-text' };
  const count = layout.pages.filter((page) => page.twoColumns).length;
  return count > 0
    ? { check, status: 'problem', code: 'two-column-pages', count }
    : { check, status: 'ok', code: 'one-column' };
}

/** Tables: cells may be read out of order, or skipped. */
export function checkTables({ layout }: ReadDocument): Finding {
  const check = 'tables';
  if (layout.kind === 'pdf') {
    return { check, status: 'not-applicable', code: 'tables-not-visible' };
  }
  return layout.tableCount > 0
    ? { check, status: 'warning', code: 'has-table', count: layout.tableCount }
    : { check, status: 'ok', code: 'no-table' };
}

/** Text inside an image is not text: without OCR, a reader sees nothing there. */
export function checkImages({ lines, layout }: ReadDocument): Finding {
  const check = 'images';
  if (layout.kind === 'docx') {
    return layout.imageCount > 0
      ? { check, status: 'warning', code: 'has-image', count: layout.imageCount }
      : { check, status: 'ok', code: 'no-image' };
  }

  const { pages } = layout;
  if (!hasReadableText(lines)) {
    return { check, status: 'problem', code: 'image-only-file', count: pages.length };
  }
  const textless = pages.filter((page) => page.characters < MIN_TEXT_CHARACTERS);
  const imagePages = textless.filter((page) => page.hasImage === true).length;
  if (imagePages > 0) return { check, status: 'problem', code: 'image-page', count: imagePages };
  const withImage = pages.filter((page) => page.hasImage === true).length;
  if (withImage > 0) return { check, status: 'warning', code: 'has-image', count: withImage };
  // No image, or no time to look for one: a blank page, or letters drawn as shapes.
  if (textless.length > 0) {
    return { check, status: 'warning', code: 'textless-page', count: textless.length };
  }
  return pages.some((page) => page.hasImage === undefined)
    ? { check, status: 'not-applicable', code: 'images-not-measured' }
    : { check, status: 'ok', code: 'no-image' };
}

/** One or two pages is the usual length in both the Brazilian and the American format. */
export const MAX_USUAL_PAGES = 2;

export function checkPages({ layout }: ReadDocument): Finding {
  const check = 'pages';
  if (layout.kind === 'docx') {
    return { check, status: 'not-applicable', code: 'pages-not-visible' };
  }
  const count = layout.pages.length;
  return count > MAX_USUAL_PAGES
    ? { check, status: 'warning', code: 'many-pages', count }
    : { check, status: 'ok', code: 'pages-ok', count };
}
