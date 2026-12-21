import { findDateRange, type DateRange, type DateRangeMatch } from './dates';
import { isRegion } from './contact';
import { FIELD_SEPARATOR, hasLabel, isBullet, stripBullet, trimSeparators } from './text';

/**
 * Groups the lines of a dated section (experience, education) into entries.
 *
 * An entry starts with one or two title lines and a date range, in any of these layouts:
 *
 *   Analista de BI — Distribuidora Exemplo (fictícia) | 03/2021 – 08/2024
 *
 *   Analista de BI
 *   Distribuidora Exemplo (fictícia)
 *   mar/2021 – atual
 *
 * The lines after it are bullets (highlights) or prose (summary) until the next title and date.
 */
export interface RawEntry {
  /** Title pieces with the dates cut out: ["Analista de BI", "Distribuidora Exemplo (fictícia)"]. */
  readonly titles: readonly string[];
  readonly dates?: DateRange;
  /** The bullets, and any text below the first of them, so the order of the resume is kept. */
  readonly highlights: readonly string[];
  /** The text above the first bullet. */
  readonly prose: readonly string[];
}

/** How many lines above a date can still belong to the same title block. */
const TITLE_LINES = 2;

export function groupEntries(
  lines: readonly string[],
  split: (line: string) => string[] = splitTitle,
): RawEntry[] {
  const dateAt = lines.map(datedTitle);
  const entries: { titles: string[]; dates?: DateRange; highlights: string[]; prose: string[] }[] =
    [];

  let index = 0;
  while (index < lines.length) {
    const line = lines[index] ?? '';
    const dateIndex = nextDateLine(dateAt, lines, index);
    const current = entries.at(-1);
    // An entry with no dates may still be waiting for them, unless its text has already started.
    const isWaiting =
      current !== undefined && current.dates === undefined && current.highlights.length === 0;
    const startsEntry = dateIndex !== undefined && !isWaiting;

    if (startsEntry) {
      const titles: string[] = [];
      for (let i = index; i <= dateIndex; i++) {
        titles.push(...split(i === dateIndex ? (dateAt[i]?.rest ?? '') : (lines[i] ?? '')));
      }
      const dates = dateAt[dateIndex]?.range;
      entries.push({ titles, ...(dates && { dates }), highlights: [], prose: [] });
      index = dateIndex + 1;
      continue;
    }

    if (current === undefined) {
      // Text before any dated entry: an undated entry ("Universidade X" with no year).
      entries.push({ titles: split(line), highlights: [], prose: [] });
    } else if (!current.dates && !isWaiting && isUndatedTitle(lines, index)) {
      entries.push({ titles: split(line), highlights: [], prose: [] });
    } else if (isBullet(line)) {
      current.highlights.push(stripBullet(line));
    } else if (
      isWaiting &&
      line.length <= MAX_TITLE_REST &&
      !/[.;!]$/.test(line) &&
      !isLabeledText(line)
    ) {
      current.titles.push(...split(line));
    } else {
      (current.highlights.length > 0 ? current.highlights : current.prose).push(line);
    }
    index++;
  }
  return entries;
}

/** "Período: 01/2018 a 12/2022": the word only announces the dates. */
const DATE_LABEL = /^(?:per[ií]odo|period|datas?|dates?)\s*:?$/i;

/** "Empresa: Acme", "Cargo: Vendedora", "GPA: 3.8": labels that are part of a title. */
const TITLE_LABEL =
  /^(?:empresa|cargo|fun[cç][aã]o|local|institui[cç][aã]o|curso|company|employer|position|role|title|location|school|degree)\s*:|\bgpa\s*:/i;

/** "Tecnologias: Go, Kafka": a detail of the entry above, never the title of the next one. */
function isLabeledText(line: string): boolean {
  return hasLabel(line) && !TITLE_LABEL.test(line);
}

/** Longest text left beside the dates for the line to still be a title ("Analyst — Acme"). */
const MAX_TITLE_REST = 90;

/**
 * The dates of a title line. A bullet, or a sentence that merely mentions a year
 * ("Cut costs by 20% in 2022."), is not a title line.
 */
function datedTitle(line: string): DateRangeMatch | undefined {
  if (isBullet(line) || /[.;!]$/.test(line)) return undefined;
  const match = findDateRange(line);
  return match && match.rest.length <= MAX_TITLE_REST
    ? { ...match, rest: match.rest.replace(DATE_LABEL, '') }
    : undefined;
}

/**
 * "Estagiária — Empresa Y" between two bullets: the title of another entry, in a resume with no
 * dates. Only asked for there: with dates, the dates tell where an entry starts.
 */
export function isUndatedTitle(lines: readonly string[], index: number): boolean {
  const line = lines[index] ?? '';
  return (
    /^\p{Lu}/u.test(line) &&
    line.length <= MAX_TITLE_REST &&
    !/[.;!]$/.test(line) &&
    !isLabeledText(line) &&
    isBullet(lines[index + 1] ?? '') &&
    line.split(FIELD_SEPARATOR).filter((piece) => piece.trim() !== '').length > 1
  );
}

/** The index of a date line at `from` or just below it, with only title-like lines in between. */
function nextDateLine(
  dateAt: readonly (DateRangeMatch | undefined)[],
  lines: readonly string[],
  from: number,
): number | undefined {
  for (let i = from; i < Math.min(lines.length, from + TITLE_LINES + 1); i++) {
    const line = lines[i] ?? '';
    if (dateAt[i] !== undefined) return i;
    // A bullet or a full sentence belongs to the entry above, not to a title block.
    if (isBullet(line) || /[.;!]$/.test(line)) return undefined;
    // So does a labeled line, unless dates alone are right below it: "Vendedora: Loja X" / "2019".
    if (isLabeledText(line) && dateAt[i + 1]?.rest !== '') return undefined;
  }
  return undefined;
}

/** "B.S. in Computer Science, University of Example" → split on separators and on ", Capital". */
export function splitFields(line: string): string[] {
  return line
    .split(FIELD_SEPARATOR)
    .flatMap((piece) => piece.split(/,\s+(?=\p{Lu})/u))
    .reduce<string[]>((pieces, piece) => {
      // "Austin" + "TX" is one place.
      const city = isRegion(piece.trim()) ? pieces.pop() : undefined;
      return [...pieces, city === undefined ? piece : `${city}, ${piece}`];
    }, [])
    .map(trimSeparators)
    .filter((piece) => piece !== '');
}

/** Job titles also split on "at"/"na"/"no": "Engineer at Acme" → ["Engineer", "Acme"]. */
export function splitTitle(line: string): string[] {
  return splitFields(line).flatMap((piece) => piece.split(/\s+(?:at|na|no)\s+(?=\p{Lu})/u));
}
