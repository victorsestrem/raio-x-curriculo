import type { ReadDocument } from './document';
import type { Finding } from './finding';
import { findEmail, findPhone } from '../resume/contact';
import { findDates, findDateRange, type WrittenDates } from '../resume/dates';
import { splitSections, type Section } from '../resume/sections';
import { hasReadableText, isBullet } from '../resume/text';

/** Quotes are evidence, not a listing: a few, and short. */
const MAX_QUOTES = 3;
const MAX_QUOTE_LENGTH = 60;

/** Sections: does the resume use titles a reader knows, and are the main ones there? */
export function checkSections({ lines }: ReadDocument): Finding {
  const check = 'sections';
  if (!hasReadableText(lines)) return { check, status: 'not-applicable', code: 'no-text' };

  const { header, sections } = splitSections(lines);
  // The first two lines are the name and the headline, often in capitals too.
  const unknown = [header.slice(2), ...sections.map((section) => section.lines)].flatMap(
    unknownHeadings,
  );
  const quotes = unknown.slice(0, MAX_QUOTES);

  if (sections.length === 0) {
    return {
      check,
      status: 'problem',
      code: 'no-sections',
      ...(quotes.length > 0 && { quotes }),
    };
  }
  if (!sections.some(isDated)) {
    return { check, status: 'warning', code: 'no-core-section', count: sections.length };
  }
  return quotes.length > 0
    ? { check, status: 'warning', code: 'unknown-headings', count: unknown.length, quotes }
    : { check, status: 'ok', code: 'sections-found', count: sections.length };
}

/** Experience and education: the sections whose entries carry dates. */
function isDated({ kind }: Section): boolean {
  return kind === 'work' || kind === 'education';
}

const MAX_HEADING_LENGTH = 45;

/** How many lines below a title its dates may be: "EMPRESA" / "Cargo" / "03/2021 – atual". */
const DATE_DISTANCE = 2;

/**
 * Lines that look like a section title we do not know: alone, short and all in capitals.
 * Company names and job titles are often in capitals as well, so a line with a date on it or just
 * below is left out, and so is a run of capital lines (a list, or a resume typed in capitals).
 */
function unknownHeadings(lines: readonly string[]): string[] {
  return lines.filter(
    (line, index) =>
      isCapitalTitle(line) &&
      index < lines.length - 1 &&
      !isCapitalTitle(lines[index - 1] ?? '') &&
      !isCapitalTitle(lines[index + 1] ?? '') &&
      !lines
        .slice(index, index + DATE_DISTANCE + 1)
        .some((near) => findDateRange(near) !== undefined),
  );
}

function isCapitalTitle(line: string): boolean {
  return (
    line.length <= MAX_HEADING_LENGTH &&
    !isBullet(line) &&
    /\p{Lu}{5}/u.test(line) &&
    /^[\p{Lu}\s&/-]+:?$/u.test(line)
  );
}

/** "03/21", "jan/21": a year with two digits, which can be taken for a day or a month. */
const SHORT_YEAR = /(?<![\p{L}\d/])(?:\d{1,2}|\p{L}{3})\/\d{2}(?![\d/])/u;

/** Dates: are there any next to jobs and courses, and are they all written the same way? */
export function checkDates({ lines }: ReadDocument): Finding {
  const check = 'dates';
  // Bullets tell what was done; a year in one ("meta de 2023") is not the date of a job.
  const dated = splitSections(lines)
    .sections.filter(isDated)
    .map(({ kind, lines: all }) => ({ kind, lines: all.filter((line) => !isBullet(line)) }));
  const titles = dated.flatMap((section) => section.lines);
  if (titles.length === 0) return { check, status: 'not-applicable', code: 'no-dated-section' };

  const short = titles.flatMap((line) => SHORT_YEAR.exec(line)?.[0] ?? []);
  if (short.length > 0) {
    return { check, status: 'warning', code: 'short-year', quotes: short.slice(0, MAX_QUOTES) };
  }

  const found = titles.flatMap((line) => findDates(line) ?? []);
  if (found.length === 0) return { check, status: 'problem', code: 'no-dates' };

  const numeric = firstWith(found, 'numeric');
  const named = firstWith(found, 'named');
  if (numeric && named) {
    return { check, status: 'warning', code: 'mixed-dates', quotes: [named.text, numeric.text] };
  }

  // A course may well be "2014 – 2017"; a job with years only hides how long it lasted.
  const jobDates = dated
    .filter((section) => section.kind === 'work')
    .flatMap((section) => section.lines.flatMap((line) => findDates(line) ?? []));
  const yearOnly = jobDates.filter(({ styles }) => styles.every((style) => style === 'year'));
  if (yearOnly.length > 0) {
    const quotes = yearOnly.slice(0, MAX_QUOTES).map(({ text }) => text);
    return { check, status: 'warning', code: 'year-only', count: yearOnly.length, quotes };
  }
  return { check, status: 'ok', code: 'dates-consistent', count: found.length };
}

function firstWith(
  found: readonly WrittenDates[],
  style: WrittenDates['styles'][number],
): WrittenDates | undefined {
  return found.find(({ styles }) => styles.includes(style));
}

/** Contact: an e-mail and a phone number that can be read as text, anywhere in the resume. */
export function checkContact({ lines }: ReadDocument): Finding {
  const check = 'contact';
  if (!hasReadableText(lines)) return { check, status: 'not-applicable', code: 'no-text' };

  const text = lines.join('\n');
  const email = findEmail(text);
  const phone = findPhone(text);
  const quotes = [email, phone].flatMap((value) => value?.slice(0, MAX_QUOTE_LENGTH) ?? []);
  if (email && phone) return { check, status: 'ok', code: 'contact-found', quotes };
  if (email) return { check, status: 'warning', code: 'no-phone', quotes };
  if (phone) return { check, status: 'warning', code: 'no-email', quotes };
  return { check, status: 'problem', code: 'no-contact' };
}

/**
 * Word counts that call for a second look. A judgment call (docs/adr/0004): two full pages hold
 * around 1,000 words, and under 50 there is barely a name, a job and a course.
 */
export const USUAL_WORDS = { min: 50, max: 1_200 } as const;

export function checkTextVolume({ lines }: ReadDocument): Finding {
  const check = 'text-volume';
  if (!hasReadableText(lines)) return { check, status: 'not-applicable', code: 'no-text' };

  const count = lines.reduce(
    (total, line) => total + line.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length,
    0,
  );
  if (count < USUAL_WORDS.min) return { check, status: 'warning', code: 'little-text', count };
  if (count > USUAL_WORDS.max) return { check, status: 'warning', code: 'much-text', count };
  return { check, status: 'ok', code: 'text-ok', count };
}
