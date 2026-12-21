import {
  extractJobTerms,
  JOB_TEXT_MAX_CHARACTERS,
  type TermImportance,
} from '../domain/matching/job-terms';
import { matchTerms, type TermStatus } from '../domain/matching/match';
import { resumeToLines, type ResumeSection } from '../domain/matching/resume-lines';
import { computeScore } from '../domain/matching/score';
import type { ParsedResume } from '../domain/resume/resume';

export type { ResumeSection, TermImportance, TermStatus };

export const JOB_LIMITS = { maxCharacters: JOB_TEXT_MAX_CHARACTERS } as const;

/** Why there is no score: nothing pasted, too much pasted, or nothing recognizable in it. */
export type MatchErrorCode = 'job-empty' | 'job-too-long' | 'no-terms';

/** One term of the job, as the result screen lists it. */
export interface TermResult {
  readonly id: string;
  readonly label: string;
  readonly importance: TermImportance;
  readonly status: TermStatus;
  /** For `synonym`: the name the resume used instead. */
  readonly resumeLabel?: string;
}

/** A highlighted stretch of a resume line. Marks of one line never overlap and are in order. */
export interface LineMark {
  readonly start: number;
  readonly end: number;
  readonly status: Exclude<TermStatus, 'missing'>;
  readonly termId: string;
}

export interface HighlightedLine {
  readonly section: ResumeSection;
  readonly text: string;
  readonly marks: readonly LineMark[];
}

export interface MatchReport {
  /** 0 to 100, integer. */
  readonly score: number;
  /** In the order the job mentions them. */
  readonly terms: readonly TermResult[];
  /** The resume, line by line, with every job term it contains marked. */
  readonly resume: readonly HighlightedLine[];
}

export type MatchOutcome =
  | { readonly ok: true; readonly report: MatchReport }
  | { readonly ok: false; readonly error: MatchErrorCode };

export type MatchResumeToJob = (parsed: ParsedResume, jobText: string) => MatchOutcome;

/** The resume line by line with nothing marked: what is shown before there is a job to compare. */
export function listResumeLines(parsed: ParsedResume): readonly HighlightedLine[] {
  return resumeToLines(parsed).map((line) => ({ ...line, marks: [] }));
}

/**
 * Use case: compare a parsed resume with a pasted job description, with no AI and no network.
 * Pure and deterministic: the same resume and job always give the same report.
 */
export const matchResumeToJob: MatchResumeToJob = (parsed, jobText) => {
  const job = extractJobTerms(jobText);
  if (!job.ok) return { ok: false, error: job.error === 'empty' ? 'job-empty' : 'job-too-long' };
  if (job.terms.length === 0) return { ok: false, error: 'no-terms' };

  const lines = resumeToLines(parsed);
  const matches = matchTerms(
    job.terms,
    lines.map((line) => line.text),
  );
  const score = computeScore(matches) ?? 0;

  const marks: LineMark[][] = lines.map(() => []);
  for (const { term, occurrences } of matches) {
    for (const { line, start, end, status } of occurrences) {
      marks[line]?.push({ start, end, status, termId: term.id });
    }
  }

  return {
    ok: true,
    report: {
      score,
      terms: matches.map(({ term, status, resumeLabel }) => ({
        id: term.id,
        label: term.label,
        importance: term.importance,
        status,
        ...(resumeLabel !== undefined && { resumeLabel }),
      })),
      resume: lines.map((line, index) => ({
        ...line,
        marks: (marks[index] ?? []).sort((a, b) => a.start - b.start),
      })),
    },
  };
};
