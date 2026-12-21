import type { ReadDocument } from '../../domain/ats/document';
import type { DocumentKind } from '../../domain/resume/document-kind';

/**
 * Port: reads the text out of a resume file. One adapter per file kind (PDF, DOCX).
 * The adapter only extracts text and measures the layout; turning text into a resume, and judging
 * what a layout does to an ATS, are domain rules.
 */
export interface ResumeParser {
  readonly kind: DocumentKind;
  /**
   * Resolves with the document's lines in reading order and what was measured of its layout.
   * Rejects with a `ResumeParseError` when a limit is hit or the file cannot be read.
   */
  extractText(bytes: ArrayBuffer, limits: ParseLimits): Promise<ReadDocument>;
}

export interface ParseLimits {
  readonly maxPages: number;
  /** Wall-clock budget for the whole read; the adapter stops its worker when it runs out. */
  readonly timeoutMs: number;
}

/** Why a file could not be opened or read. The UI turns each code into a message for the user. */
export type ResumeParseErrorCode =
  /** File is larger than the size limit. */
  | 'too-large'
  /** The file holds more text than any resume (a Word file can pack a lot into a few KB). */
  | 'too-long'
  /** PDF has more pages than the limit. */
  | 'too-many-pages'
  /** Reading took longer than the time limit and was stopped. */
  | 'timeout'
  /** Not a PDF or a .docx (checked by content, not by name). */
  | 'unsupported'
  /** The file has the right kind but is damaged, encrypted or empty. */
  | 'unreadable';

export class ResumeParseError extends Error {
  override readonly name = 'ResumeParseError';
  readonly code: ResumeParseErrorCode;

  constructor(code: ResumeParseErrorCode, options?: { readonly cause?: unknown }) {
    super(`Could not read the resume: ${code}`, options);
    this.code = code;
  }
}
