import type { JobTerm } from './job-terms';
import { buildIndex, findTerms } from './term-index';

/**
 * - `have`: the resume uses the same name the job used ("Power BI" / "PowerBI").
 * - `synonym`: the resume uses another name of the same group ("planilhas" for "Excel").
 * - `missing`: neither.
 */
export type TermStatus = 'have' | 'synonym' | 'missing';

/** Where a job term was found in the resume: line number and character range, for the marker. */
export interface Occurrence {
  readonly line: number;
  readonly start: number;
  readonly end: number;
  readonly status: Exclude<TermStatus, 'missing'>;
}

export interface TermMatch {
  readonly term: JobTerm;
  readonly status: TermStatus;
  /** For `synonym`: the other name as the resume wrote it ("planilhas"). */
  readonly resumeLabel?: string;
  readonly occurrences: readonly Occurrence[];
}

/**
 * Looks for each job term in the resume lines. Only the groups the job asked for are indexed,
 * so the resume is scanned once, in time proportional to its length.
 */
export function matchTerms(terms: readonly JobTerm[], lines: readonly string[]): TermMatch[] {
  const index = buildIndex(terms.map((term) => term.group));
  const byGroup = new Map(terms.map((term) => [term.group.id, term]));
  const found = new Map<string, { occurrences: Occurrence[]; resumeLabel?: string }>();

  lines.forEach((line, lineNumber) => {
    for (const hit of findTerms(line, index)) {
      const term = byGroup.get(hit.ref.group.id);
      if (!term) continue;
      const status = term.names.includes(hit.ref.name) ? 'have' : 'synonym';
      const entry = found.get(term.id) ?? { occurrences: [] };
      if (status === 'synonym') entry.resumeLabel ??= hit.raw;
      entry.occurrences.push({ line: lineNumber, start: hit.start, end: hit.end, status });
      found.set(term.id, entry);
    }
  });

  return terms.map((term): TermMatch => {
    const entry = found.get(term.id);
    const occurrences = entry?.occurrences ?? [];
    if (occurrences.some((occurrence) => occurrence.status === 'have')) {
      return { term, status: 'have', occurrences };
    }
    if (entry?.resumeLabel !== undefined) {
      return { term, status: 'synonym', resumeLabel: entry.resumeLabel, occurrences };
    }
    return { term, status: 'missing', occurrences };
  });
}
