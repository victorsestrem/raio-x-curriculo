import type { JobTerm } from './job-terms';
import { compactKey, phraseKey, tokenize } from './normalize';
import { buildIndex, findTerms, type FoundTerm } from './term-index';

/**
 * - `have`: the resume uses the same name the job used ("Power BI" / "PowerBI"), alone or inside
 *   a longer name of the group ("Excel" inside "Excel avançado", "SQL" inside "consultas SQL").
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
  const jobSpellings = new Map(terms.map((term) => [term.id, spellingKeys(term)]));
  const found = new Map<string, { occurrences: Occurrence[]; resumeLabel?: string }>();

  lines.forEach((line, lineNumber) => {
    for (const hit of findTerms(line, index)) {
      const term = byGroup.get(hit.ref.group.id);
      if (!term) continue;
      const status =
        term.names.includes(hit.ref.name) || containsAny(hit, jobSpellings.get(term.id) ?? [])
          ? 'have'
          : 'synonym';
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

interface SpellingKeys {
  readonly phrase: string;
  readonly compact: string;
  readonly length: number;
}

/** The keys of every spelling of the names the job used, ready to be looked for inside a hit. */
function spellingKeys(term: JobTerm): readonly SpellingKeys[] {
  return term.names.flatMap((name) =>
    (term.group.names[name] ?? []).map((spelling) => {
      const tokens = tokenize(spelling);
      return { phrase: phraseKey(tokens), compact: compactKey(tokens), length: tokens.length };
    }),
  );
}

/**
 * Whether the resume's words contain, as consecutive words, a name the job used. The resume
 * scan takes the longest name first, so "Excel avançado" is found where the job asked for
 * "Excel"; the job's own word is right there, so it counts in full. Hits are a few words long,
 * so this costs a handful of comparisons per hit.
 */
function containsAny(
  hit: FoundTerm,
  spellings: readonly SpellingKeys[],
): boolean {
  const tokens = tokenize(hit.raw);
  return spellings.some(({ phrase, compact, length }) => {
    for (let start = 0; start + length <= tokens.length; start++) {
      if (phraseKey(tokens.slice(start, start + length)) === phrase) return true;
    }
    // A glued spelling in the resume ("PowerBI") is one word that equals the glued key.
    return tokens.some((token) => token.key === compact);
  });
}
