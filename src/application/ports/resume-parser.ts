import type { DocumentKind } from '../../domain/resume/document-kind';

/**
 * Port: reads the text out of a resume file. One adapter per file kind (PDF, DOCX).
 * The adapter only extracts text; turning text into a resume is a domain rule.
 */
export interface ResumeParser {
  readonly kind: DocumentKind;
  /**
   * Resolves with the document's lines in reading order.
   * Rejects with a `ResumeParseError` when a limit is hit or the file cannot be read.
   */
  extractText(bytes: ArrayBuffer, limits: ParseLimits): Promise<ExtractedText>;
}

export interface ExtractedText {
  readonly lines: readonly string[];
  /** Pages in the document, when the format has pages (PDF). */
  readonly pageCount?: number;
}

export interface ParseLimits {
  readonly maxPages: number;
  /** Wall-clock budget for the whole read; the adapter stops its worker when it runs out. */
  readonly timeoutMs: number;
}

/** Why a resume could not be read. The UI turns each code into a message for the user. */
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
  /** PDF without a text layer: a scan or an image saved as PDF. */
  | 'image-only'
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
