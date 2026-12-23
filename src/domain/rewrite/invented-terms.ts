import { compactKey, normalizeWord, tokenize, type Token } from '../matching/normalize';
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
      const spelled = NUMBER_WORDS.get(token.key);
      if (spelled) numbers.add(spelled);
      // "Power BI" in the original lets the new sentence write "PowerBI".
      for (let size = 2; size <= 3; size += 1) {
        keys.add(compactKey(tokens.slice(index, index + size)));
      }
    });
    for (const { value } of numbersIn(text)) numbers.add(value);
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
  const numbers = numbersIn(sentence);
  // Each with where it starts, to list them in the order the sentence has them.
  const invented: (InventedTerm & { readonly at: number })[] = numbers
    .filter(({ value }) => !facts.numbers.has(value))
    .map(({ text, start, end }) => ({
      kind: 'number',
      text: `${text}${/^\s?%/u.test(sentence.slice(end)) ? '%' : ''}`,
      at: start,
    }));
  // Numbers and currency signs are blanked, keeping every position, before looking for words.
  const words = numbers
    .reduce(
      (text, { start, end }) => text.slice(0, start) + ' '.repeat(end - start) + text.slice(end),
      sentence,
    )
    .replace(CURRENCY, (sign) => ' '.repeat(sign.length));
  const { found, leftover } = findInTokens(words, tokenize(words), INDEX);
  invented.push(
    ...found
      .filter((term) => !facts.groups.has(term.ref.group.id))
      .map((term) => ({ kind: 'name' as const, text: term.raw, at: term.start })),
  );

  let name: Token[] = [];
  const closeName = () => {
    if (name.length > 0) {
      const start = name[0]?.start ?? 0;
      invented.push({ kind: 'name', text: sentence.slice(start, name.at(-1)?.end), at: start });
    }
    name = [];
  };
  for (const token of leftover) {
    const previous = name.at(-1);
    if (previous && words.slice(previous.end, token.start).trim() !== '') closeName();
    const spelled = NUMBER_WORDS.get(token.key);
    if (spelled !== undefined) {
      closeName();
      if (!facts.numbers.has(spelled)) {
        invented.push({ kind: 'number', text: token.raw, at: token.start });
      }
    } else if (/\p{N}/u.test(token.raw)) {
      // "S3", "B2B": a name with a digit in it, checked whatever its case.
      closeName();
      if (!facts.keys.has(token.key)) {
        invented.push({ kind: 'name', text: token.raw, at: token.start });
      }
    } else if (isNewName(words, token, facts)) {
      name.push(token);
    } else {
      closeName();
    }
  }
  closeName();
  return dedupe(invented.sort((a, b) => a.at - b.at).map(({ kind, text }) => ({ kind, text })));
}

/**
 * The other way round: the numbers, known terms and names of the original that the new sentence
 * dropped ("1.500.000", "Souza"), so the person sees what a rewrite lost before accepting it.
 */
export function findLostTerms(original: string, sentence: string): InventedTerm[] {
  return findInventedTerms(original, collectFacts([sentence]));
}

function isNewName(sentence: string, token: Token, facts: SourceFacts): boolean {
  if (!/^\p{Lu}/u.test(token.raw) || COMMON_CAPITALS.has(token.key)) return false;
  if (facts.keys.has(token.key) || facts.keys.has(compactKey([token]))) return false;
  // "LGPD" is a name wherever it is; "Liderei" opening the sentence is only a verb.
  const acronym = /^\p{Lu}{2,}$/u.test(token.raw);
  const before = sentence.slice(0, token.start).trimEnd();
  return acronym || !(before === '' || /[.!?:;]$/u.test(before));
}

const CURRENCY = /R\$|US\$|U\$|\$|€|£/gu;
/** A number standing on its own: "18", "18,5", "1.200", "1.200,50"; not the "3" of "S3". */
const NUMBER = /(?<![\p{L}\p{N}])\d+(?:[.,]\d+)*(?![\p{L}\p{N}])/gu;

/**
 * Numbers people write out, by their key (no accents, singular). "Um" and "uma" are left out: they
 * are mostly articles ("um painel"), and would mark almost every sentence.
 */
const NUMBER_WORDS = new Map(
  Object.entries({
    dois: 2,
    duas: 2,
    três: 3,
    quatro: 4,
    cinco: 5,
    seis: 6,
    sete: 7,
    oito: 8,
    nove: 9,
    dez: 10,
    onze: 11,
    doze: 12,
    treze: 13,
    quatorze: 14,
    catorze: 14,
    quinze: 15,
    dezesseis: 16,
    dezessete: 17,
    dezoito: 18,
    dezenove: 19,
    vinte: 20,
    cem: 100,
    mil: 1_000,
    milhão: 1_000_000,
    milhões: 1_000_000,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12,
    thirteen: 13,
    fourteen: 14,
    fifteen: 15,
    sixteen: 16,
    seventeen: 17,
    eighteen: 18,
    nineteen: 19,
    twenty: 20,
    hundred: 100,
    thousand: 1_000,
    million: 1_000_000,
  }).map(([word, value]) => [normalizeWord(word), String(value)]),
);

interface FoundNumber {
  readonly text: string;
  readonly value: string;
  readonly start: number;
  readonly end: number;
}

function numbersIn(text: string): FoundNumber[] {
  return [...text.matchAll(NUMBER)].map((match) => ({
    text: match[0],
    value: numberValue(match[0]),
    start: match.index,
    end: match.index + match[0].length,
  }));
}

/**
 * One way of writing each number, so "18,5" and "18.5" meet, "1.200" and "1,200" meet, and "185"
 * does not meet "18,5". The last separator is the decimal one unless three digits follow it and it
 * is the only kind of separator ("1.200" is a thousand and two hundred).
 */
export function numberValue(number: string): string {
  const last = Math.max(number.lastIndexOf('.'), number.lastIndexOf(','));
  const integer = (digits: string) => digits.replace(/^0+(?=\d)/u, '');
  if (last < 0) return integer(number);
  const head = number.slice(0, last).replace(/[.,]/gu, '');
  const tail = number.slice(last + 1);
  const oneKind = !(number.includes('.') && number.includes(','));
  if (tail.length === 3 && oneKind) return integer(head + tail);
  const decimals = tail.replace(/0+$/u, '');
  return decimals === '' ? integer(head) : `${integer(head)}.${decimals}`;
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
