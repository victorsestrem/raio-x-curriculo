import { detectDocumentKind } from '../domain/resume/document-kind';
import type { ParsedResume } from '../domain/resume/resume';
import { textToResume } from '../domain/resume/text-to-resume';
import {
  ResumeParseError,
  type ParseLimits,
  type ResumeParseErrorCode,
  type ResumeParser,
} from './ports/resume-parser';

export type { ParsedResume, ResumeParseErrorCode };

/** What the app accepts. A resume is one or two pages; these leave plenty of room. */
export const RESUME_LIMITS = {
  maxBytes: 10 * 1024 * 1024,
  maxPages: 10,
  timeoutMs: 10_000,
} as const satisfies ParseLimits & { readonly maxBytes: number };

/**
 * Below this many letters and digits, a PDF has no text layer worth reading: it is a scan or an
 * image saved as PDF, and an applicant tracking system cannot read it either.
 */
const MIN_TEXT_CHARACTERS = 40;

/** The slice of a browser `File` the use case needs, so tests can pass a plain object. */
export interface ResumeFile {
  readonly size: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export type ParseResumeResult =
  | { readonly ok: true; readonly parsed: ParsedResume; readonly summary: ResumeSummary }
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
export function createParseResume(parsers: readonly ResumeParser[]): ParseResume {
  return async (file) => {
    if (file.size > RESUME_LIMITS.maxBytes) return failure('too-large');

    try {
      const bytes = await file.arrayBuffer();
      const kind = detectDocumentKind(new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 1028)));
      const parser = parsers.find((candidate) => candidate.kind === kind);
      if (!parser) return failure('unsupported');

      const { lines } = await parser.extractText(bytes, RESUME_LIMITS);
      if (countTextCharacters(lines) < MIN_TEXT_CHARACTERS) {
        return failure(kind === 'pdf' ? 'image-only' : 'unreadable');
      }

      const parsed = textToResume(lines);
      return { ok: true, parsed, summary: summarize(parsed) };
    } catch (error) {
      return failure(error instanceof ResumeParseError ? error.code : 'unreadable');
    }
  };
}

function failure(error: ResumeParseErrorCode): ParseResumeResult {
  return { ok: false, error };
}

function countTextCharacters(lines: readonly string[]): number {
  return lines.join('').replace(/[^\p{L}\p{N}]/gu, '').length;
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
