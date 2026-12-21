import type { ReadDocument } from '../domain/ats/document';
import { detectDocumentKind } from '../domain/resume/document-kind';
import type { ParsedResume } from '../domain/resume/resume';
import { breakLongLines, hasReadableText } from '../domain/resume/text';
import { textToResume } from '../domain/resume/text-to-resume';
import {
  ResumeParseError,
  type ParseLimits,
  type ResumeParseErrorCode,
  type ResumeParser,
} from './ports/resume-parser';

export type { ParsedResume, ReadDocument };

/** What the app accepts. A resume is one or two pages; these leave plenty of room. */
export const RESUME_LIMITS = {
  maxBytes: 10 * 1024 * 1024,
  maxPages: 10,
  timeoutMs: 10_000,
  /**
   * The text rules run on the page's main thread, after the worker. Longer lines are broken at a
   * space before they reach them (nothing is dropped), so no rule ever sees a huge line.
   */
  maxLineLength: 1_000,
  /**
   * Ten dense pages are about 50 thousand characters. A Word file compresses so well that 10 MB
   * can hold far more; past this, it is not a resume and reading it would freeze the page.
   */
  maxTextCharacters: 200_000,
} as const satisfies ParseLimits & {
  readonly maxBytes: number;
  readonly maxLineLength: number;
  readonly maxTextCharacters: number;
};

/** The slice of a browser `File` the use case needs, so tests can pass a plain object. */
export interface ResumeFile {
  readonly size: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}

/** Every reason a resume is not shown: the file did not open, or it opened and has no text. */
export type ResumeReadError = ResumeParseErrorCode | 'image-only';

export type ParseResumeResult =
  | {
      readonly ok: true;
      readonly parsed: ParsedResume;
      readonly summary: ResumeSummary;
      /** The text and layout behind `parsed`, for the ATS check. */
      readonly document: ReadDocument;
    }
  /** A PDF made of images opened fine; the ATS check explains what is wrong with it. */
  | { readonly ok: false; readonly error: 'image-only'; readonly document: ReadDocument }
  | { readonly ok: false; readonly error: ResumeParseErrorCode };

/** The short "here is what we read" shown right after the upload. */
export interface ResumeSummary {
  readonly name?: string;
  readonly workCount: number;
  readonly educationCount: number;
  readonly skillCount: number;
  /** Blocks of text kept aside because they did not fit any section. */
  readonly unclassifiedCount: number;
}

export type ParseResume = (file: ResumeFile) => Promise<ParseResumeResult>;

/**
 * Use case: read a resume file into JSON Resume.
 * Checks the size before loading the file, picks the parser by the file's content, and turns every
 * failure into an error code (never an exception) so the UI always has something to say.
 */
export function createParseResume(
  parsers: readonly ResumeParser[],
  /** Told about failures that have no error code (a bug, or a file a library choked on). */
  onUnexpectedError: (error: unknown) => void = () => undefined,
): ParseResume {
  return async (file) => {
    if (file.size > RESUME_LIMITS.maxBytes) return failure('too-large');

    try {
      const bytes = await file.arrayBuffer();
      const kind = detectDocumentKind(new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 1028)));
      const parser = parsers.find((candidate) => candidate.kind === kind);
      if (!parser) return failure('unsupported');

      const read = await parser.extractText(bytes, RESUME_LIMITS);
      if (totalLength(read.lines) > RESUME_LIMITS.maxTextCharacters) return failure('too-long');
      const document: ReadDocument = {
        lines: breakLongLines(read.lines, RESUME_LIMITS.maxLineLength),
        layout: read.layout,
      };
      if (!hasReadableText(document.lines)) {
        return kind === 'pdf'
          ? { ok: false, error: 'image-only', document }
          : failure('unreadable');
      }

      const parsed = textToResume(document.lines, { wholeParagraphs: kind === 'docx' });
      return { ok: true, parsed, summary: summarize(parsed), document };
    } catch (error) {
      if (error instanceof ResumeParseError) return failure(error.code);
      onUnexpectedError(error);
      return failure('unreadable');
    }
  };
}

function failure(error: ResumeParseErrorCode): ParseResumeResult {
  return { ok: false, error };
}

function totalLength(lines: readonly string[]): number {
  return lines.reduce((total, line) => total + line.length, 0);
}

export function summarize({ resume, unclassified }: ParsedResume): ResumeSummary {
  return {
    ...(resume.basics.name && { name: resume.basics.name }),
    workCount: resume.work.length,
    educationCount: resume.education.length,
    skillCount: resume.skills.reduce(
      (total, skill) => total + Math.max(1, skill.keywords.length),
      0,
    ),
    unclassifiedCount: unclassified.length,
  };
}
