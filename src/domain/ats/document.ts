/**
 * A resume as the reader left it: the text, plus what could be measured about its layout. The
 * readers only measure; the rules in this folder decide what a measurement means.
 *
 * Each format shows different things, so the signals are a union: a PDF has pages and positions but
 * no tables (they are just text and lines on a page); a Word file has tables but no pages.
 */
export interface ReadDocument {
  /** The document's lines in reading order. */
  readonly lines: readonly string[];
  readonly layout: LayoutSignals;
}

export type LayoutSignals = PdfLayout | DocxLayout;

export interface PdfLayout {
  readonly kind: 'pdf';
  /** One entry per page, in order. */
  readonly pages: readonly PdfPageSignals[];
}

export interface PdfPageSignals {
  /** Letters and digits in the page's text layer. */
  readonly characters: number;
  /** Two blocks of text sit side by side. Absent when the page has too much on it to measure. */
  readonly twoColumns?: boolean;
  /** The page draws an image. Absent when there was no time to look. */
  readonly hasImage?: boolean;
}

export interface DocxLayout {
  readonly kind: 'docx';
  readonly tableCount: number;
  /** Tables with several lines of text in cells side by side: columns made with a table. */
  readonly columnTableCount: number;
  readonly imageCount: number;
}
