import {
  DEFAULT_RESUME_FORMAT,
  RESUME_FORMATS,
  parseResumeFormat,
  type ResumeFormat,
} from '../domain/resume/resume-format';

export type { ResumeFormat };

export interface ResumeFormatChoice {
  readonly formats: readonly ResumeFormat[];
  readonly selected: ResumeFormat;
}

/**
 * Use case: which resume formats the user can pick, and which one starts selected.
 * `preferred` is untrusted input (e.g. a URL parameter) and is validated by the domain.
 */
export function getResumeFormatChoice(preferred?: unknown): ResumeFormatChoice {
  return {
    formats: RESUME_FORMATS,
    selected: preferred === undefined ? DEFAULT_RESUME_FORMAT : parseResumeFormat(preferred),
  };
}
