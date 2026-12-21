import { compactKey, tokenize, type Token } from '../matching/normalize';
import { buildIndex, findInTokens, findTerms } from '../matching/term-index';
import { TERM_GROUPS } from '../matching/term-table';

/**
 * - `number`: a number, a percentage or a year the original does not have ("40%", "2019").
 * - `name`: a tool, a skill, a company, a title or a place the original does not mention.
 */
export type InventedKind = 'number' | 'name';

export interface InventedTerm {
  readonly kind: InventedKind;
  /** As the new sentence wrote it. */
  readonly text: string;
}

const INDEX = buildIndex(TERM_GROUPS);

/** Capitalized words that are never a fact of their own: months and the English "I". */
const COMMON_CAPITALS = new Set(
  (
    'i janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro ' +
    'january february march april may june july august september october november december'
  ).split(' '),
);

/** What the original says, prepared once for every sentence that is checked against it. */
export interface SourceFacts {
  readonly keys: ReadonlySet<string>;
  readonly numbers: ReadonlySet<string>;
  readonly groups: ReadonlySet<string>;
}

export function collectFacts(source: readonly string[]): SourceFacts {
  const keys = new Set<string>();
  const numbers = new Set<string>();
  const groups = new Set<string>();
  for (const text of source) {
    const tokens = tokenize(text);
    tokens.forEach((token, index) => {
      keys.add(token.key);
      // "Power BI" in the original lets the new sentence write "PowerBI".
      for (let size = 2; size <= 3; size += 1) {
        keys.add(compactKey(tokens.slice(index, index + size)));
      }
    });
    for (const number of numbersIn(text)) numbers.add(number);
    for (const found of findTerms(text, INDEX)) groups.add(found.ref.group.id);
  }
  return { keys, numbers, groups };
}

/**
 * The guard that the AI did not invent anything, with no AI: every number and every name of the new
 * sentence must already be somewhere in the original, compared with the same normalization as the
 * match ("Painéis" = "painel", "PowerBI" = "Power BI"). A known term counts as present when any
 * name of its group is ("planilhas" for "Excel"), so a synonym or a new word order is never marked.
 * A name is a word written with a capital letter away from the start of a sentence; a lowercase word
 * that is not a known term is not checked, so this marks what is likely new, not all that is.
 */
export function findInventedTerms(sentence: string, facts: SourceFacts): InventedTerm[] {
  const tokens = tokenize(sentence);
  const { found, leftover } = findInTokens(sentence, tokens, INDEX);
  const invented: InventedTerm[] = found
    .filter((term) => !facts.groups.has(term.ref.group.id))
    .map((term) => ({ kind: 'name', text: term.raw }));

  let name: Token[] = [];
  const closeName = () => {
    if (name.length > 0) {
      invented.push({ kind: 'name', text: sentence.slice(name[0]?.start, name.at(-1)?.end) });
    }
    name = [];
  };
  for (const token of leftover) {
    const previous = name.at(-1);
    if (previous && sentence.slice(previous.end, token.start).trim() !== '') closeName();
    if (/\p{N}/u.test(token.raw)) {
      closeName();
      if (numbersIn(token.raw).some((number) => !facts.numbers.has(number))) {
        const percent = sentence[token.end] === '%' ? '%' : '';
        invented.push({ kind: 'number', text: `${token.raw}${percent}` });
      }
    } else if (isNewName(sentence, token, facts)) {
      name.push(token);
    } else {
      closeName();
    }
  }
  closeName();
  return dedupe(invented);
}

function isNewName(sentence: string, token: Token, facts: SourceFacts): boolean {
  if (!/^\p{Lu}/u.test(token.raw) || COMMON_CAPITALS.has(token.key)) return false;
  if (facts.keys.has(token.key) || facts.keys.has(compactKey([token]))) return false;
  // "LGPD" is a name wherever it is; "Liderei" opening the sentence is only a verb.
  const acronym = /^\p{Lu}{2,}$/u.test(token.raw);
  const before = sentence.slice(0, token.start).trimEnd();
  return acronym || !(before === '' || /[.!?:;]$/u.test(before));
}

/** Digits with their separators taken out: "1.200" and "1,200" are the same number. */
function numbersIn(text: string): string[] {
  return [...text.matchAll(/\d+(?:[.,]\d+)*/gu)].map(([number]) => number.replace(/[.,]/gu, ''));
}

function dedupe(terms: readonly InventedTerm[]): InventedTerm[] {
  const seen = new Set<string>();
  return terms.filter(({ text }) => {
    const key = text.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
