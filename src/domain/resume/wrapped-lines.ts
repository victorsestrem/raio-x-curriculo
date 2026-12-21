import { findDateRange } from './dates';
import { isUndatedTitle, splitTitle } from './entries';
import { hasLabel, isBullet } from './text';

/**
 * Puts back together the sentences a PDF broke at the margin. A PDF has visual lines, not
 * paragraphs, so a bullet with three lines arrives as a "•" line and two loose ones:
 *
 *   • Cut checkout latency by 35% by moving fraud checks off
 *   the request path
 *
 * Nothing in the text says "this line continues", so this is a set of rules, from the surest to the
 * least sure. When none applies the line is left alone: a sentence in two pieces is easier to spot
 * and fix than two different things glued together. Word files have real paragraphs: not for them.
 *
 * `prose` is for sections with running text (summary, experience); in a list of skills or courses,
 * two long lines are two items.
 */
export function joinWrappedLines(
  lines: readonly string[],
  { prose = false }: { readonly prose?: boolean } = {},
): string[] {
  const longest = lines.reduce((length, line) => Math.max(length, line.length), 0);
  const hasDates = lines.some(hasTitleDate);
  const startsEntry = (index: number) =>
    opensEntry(lines, index) || (!hasDates && isUndatedTitle(lines, index));
  const joined: string[] = [];
  let inBullet = false;

  lines.forEach((line, index) => {
    const previous = lines[index - 1];
    if (previous !== undefined && !isBullet(line)) {
      const glue = glueBetween({
        previous,
        line,
        inBullet,
        isFull: isFull(previous, line, longest),
        opensEntry: startsEntry(index),
        inProse: prose && !inBullet && !startsEntry(index - 1),
      });
      if (glue !== undefined) {
        // A soft hyphen is only a place where the word may break; it is not part of the word.
        joined.push(`${(joined.pop() ?? '').replace(/\u00ad$/, '')}${glue}${line}`);
        return;
      }
    }
    inBullet = isBullet(line);
    joined.push(line);
  });
  return joined;
}

interface Break {
  readonly previous: string;
  readonly line: string;
  readonly inBullet: boolean;
  /** `previous` reaches the margin: the first word of `line` would not have fitted in it. */
  readonly isFull: boolean;
  /** `line` starts a job or a course: its dates are on it or just below. */
  readonly opensEntry: boolean;
  /** Running text, where a full line goes on below even when a sentence ends in it. */
  readonly inProse: boolean;
}

/** What goes between two pieces of the same sentence, or `undefined` when they are not one. */
function glueBetween(at: Break): '' | ' ' | undefined {
  const { previous, line } = at;
  if (/\u00ad$/.test(previous)) return '';
  const startsLower = startsWithLowercaseWord(line);
  // "front-" + "end", "e-" + "mail". The hyphen stays: most programs only break a line at a hyphen
  // that was already there, and "equi-pe" is easier to notice than "email" for "e-mail".
  if (startsLower && /\p{L}-$/u.test(previous)) return '';
  if (ENDS_MID_SENTENCE.test(previous)) return ' ';
  if (at.opensEntry) return undefined;
  if (startsLower) return at.inBullet || at.isFull ? ' ' : undefined;
  if (!at.isFull || hasLabel(line)) return undefined;
  return at.inProse || (at.inBullet && !/[.;!?:]$/.test(previous)) ? ' ' : undefined;
}

/** A comma, a dash or a word that asks for another one: the sentence cannot end there. */
const ENDS_MID_SENTENCE =
  /(?:,|\s[–—-]|\s(?:d[aeo]s?|e|em|n[ao]s?|com|por|para|ao|à|o|os|a|as|of|and|or|in|at|to|for|with|the|an|by|on|from))$/u;

/** The first word is all in lowercase: "the", "de", but not "iFood". */
function startsWithLowercaseWord(line: string): boolean {
  return /^\p{Ll}+(?![\p{L}\d])/u.test(line);
}

/** Below this, a line is short because its text is short, not because it reached the margin. */
const MIN_FULL_LINE = 30;
/** Letters have different widths, so a line at the margin may have fewer of them than the longest. */
const FULL_SHARE = 0.85;

function isFull(previous: string, line: string, longest: number): boolean {
  const firstWord = line.split(' ', 1)[0] ?? '';
  return (
    previous.length >= MIN_FULL_LINE &&
    previous.length + 1 + firstWord.length >= longest * FULL_SHARE
  );
}

/**
 * Whether a job or a course starts at this line: the dates are on it, on the next line, or two
 * lines below ("Title" / "Company" / dates). In the last case, a next line that already holds both
 * title and company means this one is the end of the bullet above.
 */
function opensEntry(lines: readonly string[], index: number): boolean {
  const line = lines[index] ?? '';
  if (isBullet(line)) return false;
  if (hasTitleDate(line)) return true;
  if (startsWithLowercaseWord(line) || /[.;!]$/.test(line)) return false;
  const next = lines[index + 1] ?? '';
  if (isBullet(next)) return false;
  if (hasTitleDate(next)) return true;
  const afterNext = lines[index + 2] ?? '';
  return !isBullet(afterNext) && hasTitleDate(afterNext) && splitTitle(next).length < 2;
}

/** Dates that belong to a title; "in 2022 for all stores" is the middle of a sentence. */
function hasTitleDate(line: string): boolean {
  const match = findDateRange(line);
  if (!match || /[.;!]$/.test(line)) return false;
  const startsWithDate = !match.rest.startsWith(line.split(' ', 1)[0] ?? '');
  return startsWithDate || !startsWithLowercaseWord(line);
}
