/** What each check looks at. One finding per check, always. */
export type CheckId =
  'columns' | 'tables' | 'images' | 'sections' | 'dates' | 'contact' | 'pages' | 'text-volume';

/**
 * - `problem`: likely to be read wrong or not at all;
 * - `warning`: some readers may trip on it;
 * - `ok`: looked for and not found;
 * - `not-applicable`: this file does not let us look. Never reported as `ok`.
 */
export type CheckStatus = 'problem' | 'warning' | 'ok' | 'not-applicable';

/** Why a check got its status. The UI turns each code into a sentence and a way to fix it. */
export type FindingCode =
  | 'one-column'
  | 'two-column-pages'
  | 'column-table'
  | 'columns-not-visible'
  | 'columns-not-measured'
  | 'no-table'
  | 'has-table'
  | 'tables-not-visible'
  | 'no-image'
  | 'has-image'
  | 'image-only-file'
  | 'image-page'
  | 'sparse-image-page'
  | 'textless-page'
  | 'images-not-measured'
  | 'sections-found'
  | 'no-sections'
  | 'no-core-section'
  | 'unknown-headings'
  | 'dates-consistent'
  | 'no-dated-section'
  | 'no-dates'
  | 'short-year'
  | 'mixed-dates'
  | 'year-only'
  | 'contact-found'
  | 'no-contact'
  | 'no-email'
  | 'no-phone'
  | 'pages-ok'
  | 'many-pages'
  | 'pages-not-visible'
  | 'text-ok'
  | 'little-text'
  | 'much-text'
  | 'no-text';

export interface Finding {
  readonly check: CheckId;
  readonly status: CheckStatus;
  readonly code: FindingCode;
  /** The number behind the finding: pages, tables, images, sections or words, by check. */
  readonly count?: number;
  /** Stretches of the resume that show it, as written. */
  readonly quotes?: readonly string[];
}
