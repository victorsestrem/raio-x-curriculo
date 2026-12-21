/** Small text helpers shared by the resume parsing rules. */

/** Lowercase, without accents and with single spaces: "  Experiência  Profissional:" → "experiencia profissional:". */
export function fold(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Below this many letters and digits there is no text worth reading: the document (or the page) is
 * a scan or an image, and an applicant tracking system cannot read it either.
 */
export const MIN_TEXT_CHARACTERS = 40;

export function countTextCharacters(lines: readonly string[]): number {
  return lines.reduce((total, line) => total + line.replace(/[^\p{L}\p{N}]/gu, '').length, 0);
}

export function hasReadableText(lines: readonly string[]): boolean {
  return countTextCharacters(lines) >= MIN_TEXT_CHARACTERS;
}

/** Bullet markers resumes use at the start of a line. */
const BULLET = /^\s*[•●▪◦‣∙·*–—-]\s+/u;

export function isBullet(line: string): boolean {
  return BULLET.test(line);
}

export function stripBullet(line: string): string {
  return line.replace(BULLET, '').trim();
}

/** "Tecnologias: React", "Stack: Go": a piece of text of its own, not a title nor the rest of a line. */
const LABEL = /^\p{Lu}[^:]{1,30}:\s/u;

export function hasLabel(line: string): boolean {
  return LABEL.test(line);
}

/**
 * Separators that join a title, a company and a date on one line: "Analyst — Acme | 2021".
 * The spaces around them are capped so a long run of blanks cannot make the search quadratic;
 * extra blanks are trimmed by `trimSeparators` afterwards.
 */
export const FIELD_SEPARATOR = /\s{1,10}[|·•–—-]\s{1,10}|\s{0,10}\|\s{0,10}|\s{1,10}[@]\s{1,10}/u;

const EDGE_CHARACTERS = new Set(' \t\n\r\f\v\u00a0|·•,;:–—-');

/** How many times `character` appears in `text` between `start` and `end`. */
function countOf(text: string, character: string, start: number, end: number): number {
  let count = 0;
  for (let index = start; index < end; index++) if (text.charAt(index) === character) count++;
  return count;
}

/**
 * Removes separator characters and spaces left at either end after a piece was cut out.
 * A parenthesis goes only when it has no partner: "Loja Exemplo (fictícia)" keeps its ")",
 * "(41" loses its "(". One pass with two indexes, so a long line costs linear time.
 */
export function trimSeparators(value: string): string {
  let start = 0;
  let end = value.length;
  const trimEdges = () => {
    while (start < end && EDGE_CHARACTERS.has(value.charAt(start))) start++;
    while (end > start && EDGE_CHARACTERS.has(value.charAt(end - 1))) end--;
  };
  trimEdges();
  // Separators never include parentheses, so the counts change only when a parenthesis is cut.
  let opens = countOf(value, '(', start, end);
  let closes = countOf(value, ')', start, end);
  while (start < end) {
    const first = value.charAt(start);
    const last = value.charAt(end - 1);
    if (first === '(' && opens > closes) {
      start++;
      opens--;
    } else if (last === ')' && closes > opens) {
      end--;
      closes--;
    } else if (last === '(') {
      end--;
      opens--;
    } else if (first === ')') {
      start++;
      closes--;
    } else break;
    trimEdges();
  }
  return value.slice(start, end);
}

/**
 * Breaks lines longer than `maxLength` at the last space before the limit (or right at the limit
 * when there is none). No text is dropped: a 1 MB paragraph becomes many ordinary lines, so every
 * rule after this works on short lines.
 */
export function breakLongLines(lines: readonly string[], maxLength: number): string[] {
  const result: string[] = [];
  for (const line of lines) {
    let rest = line;
    while (rest.length > maxLength) {
      const space = rest.lastIndexOf(' ', maxLength);
      const cut = space > 0 ? space : maxLength;
      result.push(rest.slice(0, cut));
      rest = rest.slice(space > 0 ? cut + 1 : cut);
    }
    result.push(rest);
  }
  return result;
}
