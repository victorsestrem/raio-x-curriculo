import { compactKey, phraseKey, tokenize, type Token } from './normalize';
import type { TermGroup } from './term-table';

/** Which name of which group a spelling belongs to. */
export interface NameRef {
  readonly group: TermGroup;
  /** Position of the name inside `group.names`. */
  readonly name: number;
}

/** A name, plus the exact text required when its spelling starts with `=` (see term-table.ts). */
interface IndexEntry extends NameRef {
  readonly exact?: string;
}

/** A lookup from every spelling's key to its name, built once per comparison. */
export interface TermIndex {
  readonly byKey: ReadonlyMap<string, IndexEntry>;
  /** The longest spelling, in tokens: how far ahead the scan ever looks. */
  readonly maxTokens: number;
}

/** A spelling found in a line of text. */
export interface FoundTerm {
  readonly ref: NameRef;
  /** The words as written in the text: "Power BI". */
  readonly raw: string;
  readonly start: number;
  readonly end: number;
}

/**
 * Indexes every spelling under its spaced key ("power bi") and, for spellings of more than one
 * word, its glued key ("powerbi"), so a resume that writes "PowerBI" still meets "Power BI".
 * The glued key is only ever looked up for a single word of the text: two ordinary words never
 * glue into a term ("no de" is not "node"). When two groups share a key, the first one wins;
 * the shipped table has none (a unit test checks it).
 */
export function buildIndex(groups: readonly TermGroup[]): TermIndex {
  const byKey = new Map<string, IndexEntry>();
  let maxTokens = 1;
  for (const group of groups) {
    group.names.forEach((spellings, name) => {
      for (const spelling of spellings) {
        const tokens = tokenize(spelling);
        if (tokens.length === 0) continue;
        maxTokens = Math.max(maxTokens, tokens.length);
        const entry: IndexEntry = spelling.startsWith('=')
          ? { group, name, exact: tokens.map((token) => token.raw).join(' ') }
          : { group, name };
        for (const key of new Set([phraseKey(tokens), compactKey(tokens)])) {
          if (!byKey.has(key)) byKey.set(key, entry);
        }
      }
    });
  }
  return { byKey, maxTokens };
}

/**
 * Finds the indexed terms in one line, longest first and without overlaps: in "Excel avançado"
 * the two-word term wins over "Excel". Each position tries at most `maxTokens` windows, so the
 * cost grows with the length of the line, never with its square.
 */
export function findTerms(line: string, index: TermIndex): FoundTerm[] {
  return findInTokens(line, tokenize(line), index).found;
}

/** Same as `findTerms`, on tokens already cut, also returning the tokens no term covered. */
export function findInTokens(
  line: string,
  tokens: readonly Token[],
  index: TermIndex,
): { readonly found: FoundTerm[]; readonly leftover: Token[] } {
  const found: FoundTerm[] = [];
  const leftover: Token[] = [];
  let position = 0;
  while (position < tokens.length) {
    const hit = longestAt(tokens, position, index);
    if (hit) {
      const first = tokens[position];
      const last = tokens[position + hit.length - 1];
      if (first && last) {
        found.push({
          ref: hit.ref,
          raw: line.slice(first.start, last.end),
          start: first.start,
          end: last.end,
        });
      }
      position += hit.length;
    } else {
      const token = tokens[position];
      if (token) leftover.push(token);
      position += 1;
    }
  }
  return { found, leftover };
}

function longestAt(
  tokens: readonly Token[],
  position: number,
  index: TermIndex,
): { readonly ref: NameRef; readonly length: number } | undefined {
  const longest = Math.min(index.maxTokens, tokens.length - position);
  for (let length = longest; length >= 1; length--) {
    const window = tokens.slice(position, position + length);
    const entry = index.byKey.get(phraseKey(window));
    if (!entry) continue;
    if (entry.exact !== undefined && window.map((token) => token.raw).join(' ') !== entry.exact) {
      continue;
    }
    return { ref: { group: entry.group, name: entry.name }, length };
  }
  return undefined;
}
