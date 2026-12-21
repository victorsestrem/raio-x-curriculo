import type { IsoDate } from './resume';
import { fold } from './text';

/**
 * Reads the date ranges resumes use, in Portuguese and English, into JSON Resume dates.
 *
 *   "mar/2021 – atual"         → 2021-03 … (current)
 *   "03/2021 a 08/2024"        → 2021-03 … 2024-08
 *   "Mar 2021 – Present"       → 2021-03 … (current)
 *   "março de 2019 até 2020"   → 2019-03 … 2020
 *   "desde 2019", "Since 2019" → 2019 … (current)
 *   "2018"                     → … 2018 (a single year is when it ended)
 */

const MONTHS: Readonly<Record<string, number>> = {
  jan: 1,
  janeiro: 1,
  january: 1,
  fev: 2,
  fevereiro: 2,
  feb: 2,
  february: 2,
  mar: 3,
  marco: 3,
  march: 3,
  abr: 4,
  abril: 4,
  apr: 4,
  april: 4,
  mai: 5,
  maio: 5,
  may: 5,
  jun: 6,
  junho: 6,
  june: 6,
  jul: 7,
  julho: 7,
  july: 7,
  ago: 8,
  agosto: 8,
  aug: 8,
  august: 8,
  set: 9,
  setembro: 9,
  sep: 9,
  sept: 9,
  september: 9,
  out: 10,
  outubro: 10,
  oct: 10,
  october: 10,
  nov: 11,
  novembro: 11,
  november: 11,
  dez: 12,
  dezembro: 12,
  dec: 12,
  december: 12,
};

const MONTH_NAMES = Object.keys(MONTHS)
  .sort((a, b) => b.length - a.length)
  .join('|');

/** One date: "mar/2021", "março de 2021", "Mar. 2021", "03/2021", "2021". Matched on folded text. */
const DATE = `(?:(?:${MONTH_NAMES})\\.?\\s*(?:/|de|\\s)?\\s*(?:19|20)\\d{2}|(?:0?[1-9]|1[0-2])\\s*/\\s*(?:19|20)\\d{2}|(?:19|20)\\d{2})`;

/** Words for "still there". */
const CURRENT =
  'atual(?:mente)?|presente|o momento|hoje|em andamento|cursando|present|current(?:ly)?|now|today|ongoing';

const RANGE_SEPARATOR = '\\s*(?:[-–—]|\\ba\\b|\\bate\\b|\\bto\\b|\\buntil\\b)\\s*';

/** With one of these, a single date is when it started. "De" and "from" alone do not say that. */
const SINCE = 'since|desde|a partir de';

const RANGE = new RegExp(
  `(?:(?<![\\p{L}\\d])(?:(?<since>${SINCE})|de|from)\\s+)?(?<![\\p{L}\\d/.-])(?<start>${DATE})(?:${RANGE_SEPARATOR}(?<end>${DATE}|${CURRENT}))?(?![\\d/])`,
  'u',
);

export interface DateRange {
  readonly startDate?: IsoDate;
  readonly endDate?: IsoDate;
  /** True when the range ends in "atual", "Present" and the like. */
  readonly current: boolean;
}

export interface DateRangeMatch {
  readonly range: DateRange;
  /** The line with the dates cut out, for reading the title and company that remain. */
  readonly rest: string;
}

/** Reads one date token (already folded) into `YYYY` or `YYYY-MM`. */
export function parseDate(token: string): IsoDate | undefined {
  const value = fold(token);
  const numeric = /^(\d{1,2})\s*\/\s*(\d{4})$/.exec(value);
  if (numeric?.[1] && numeric[2]) {
    const month = Number(numeric[1]);
    return month >= 1 && month <= 12 ? `${numeric[2]}-${numeric[1].padStart(2, '0')}` : undefined;
  }
  const named = /^([a-z]+)\.?\s*(?:\/|de|\s)?\s*(\d{4})$/.exec(value);
  if (named?.[1] && named[2]) {
    const month = MONTHS[named[1]];
    return month === undefined ? undefined : `${named[2]}-${String(month).padStart(2, '0')}`;
  }
  return /^\d{4}$/.test(value) ? value : undefined;
}

/**
 * Finds the first date or date range in a line. Matching runs on the folded line, which has the
 * same length as the original only when no accent was removed, so positions are re-found on a
 * folded copy that keeps one character per original character.
 */
export function findDateRange(line: string): DateRangeMatch | undefined {
  const folded = foldKeepingLength(line);
  const match = RANGE.exec(folded);
  if (!match?.groups) return undefined;

  const { since, start: startToken = '', end: endToken } = match.groups;
  const start = parseDate(startToken);
  const current =
    endToken === undefined
      ? since !== undefined
      : new RegExp(`^(?:${CURRENT})$`, 'u').test(endToken);
  const end = endToken === undefined || current ? undefined : parseDate(endToken);

  // A single date with no range is when the job or course ended ("Formação: 2020").
  const range: DateRange =
    endToken === undefined && !current
      ? { ...(start && { endDate: start }), current: false }
      : { ...(start && { startDate: start }), ...(end && { endDate: end }), current };

  const rest = joinAroundCut(
    line.slice(0, match.index).trimEnd(),
    line.slice(match.index + match[0].length).trimStart(),
  );
  return { range, rest };
}

/** "Acme (" + ")" → "Acme"; "Acme (remote," + ")" → "Acme (remote)". */
function joinAroundCut(before: string, after: string): string {
  const inside = /[([]$/.test(before) ? after.replace(/^[,;|·–—-]\s*/, '') : after;
  const start = /^[)\]]/.test(inside) ? before.replace(/\s?[,;|·–—-]$/, '') : before;
  const isEmptyPair = /[([]$/.test(start) && /^[)\]]/.test(inside);
  const text = isEmptyPair
    ? `${start.slice(0, -1)} ${inside.slice(1)}`
    : `${start}${/^[)\]]/.test(inside) || /[([]$/.test(start) ? '' : ' '}${inside}`;
  return text.replace(/\s+/g, ' ').trim();
}

/** How a date is written: "03/2021", "mar/2021" or "2021". */
export type DateStyle = 'numeric' | 'named' | 'year';

export interface WrittenDates {
  /** The date or range as written in the line. */
  readonly text: string;
  /** One per date: a range has two, unless it ends in "atual" or "Present". */
  readonly styles: readonly DateStyle[];
}

/** The first date or range of a line with the way it is written, for checking consistency. */
export function findDates(line: string): WrittenDates | undefined {
  const match = RANGE.exec(foldKeepingLength(line));
  if (!match) return undefined;
  const styles = match
    .slice(1)
    .flatMap((token?: string): DateStyle[] =>
      token === undefined || !/\d$/.test(token)
        ? []
        : [/^\d{4}$/.test(token) ? 'year' : /^\d/.test(token) ? 'numeric' : 'named'],
    );
  return { text: line.slice(match.index, match.index + match[0].length).trim(), styles };
}

/** Like `fold`, but maps each original character to exactly one character, so indexes line up. */
function foldKeepingLength(value: string): string {
  return value
    .split('')
    .map((char) => {
      const base = char.normalize('NFD').replace(/\p{M}/gu, '');
      return base.length === 1 ? base.toLowerCase() : char.toLowerCase();
    })
    .join('');
}
