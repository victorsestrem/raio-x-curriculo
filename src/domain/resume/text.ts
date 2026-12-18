/** Small text helpers shared by the resume parsing rules. */

/** Lowercase, without accents and with single spaces: "  Experiência  Profissional:" → "experiencia profissional:". */
export function fold(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Bullet markers resumes use at the start of a line. */
const BULLET = /^\s*[•●▪◦‣∙·*–—-]\s+/u;

export function isBullet(line: string): boolean {
  return BULLET.test(line);
}

export function stripBullet(line: string): string {
  return line.replace(BULLET, '').trim();
}

/** Separators that join a title, a company and a date on one line: "Analyst — Acme | 2021". */
export const FIELD_SEPARATOR = /\s+[|·•–—-]\s+|\s*\|\s*|\s+[@]\s+/u;

const EDGE_SEPARATORS = /^[\s|·•,;:–—-]+|[\s|·•,;:–—-]+$/gu;

/**
 * Removes separator characters and spaces left at either end after a piece was cut out.
 * A parenthesis goes only when it has no partner: "Loja Exemplo (fictícia)" keeps its ")",
 * "(41" loses its "(".
 */
export function trimSeparators(value: string): string {
  let text = value.replace(EDGE_SEPARATORS, '');
  for (;;) {
    const opens = text.split('(').length;
    const closes = text.split(')').length;
    if (text.startsWith('(') && opens > closes) text = text.slice(1);
    else if (text.endsWith(')') && closes > opens) text = text.slice(0, -1);
    else if (text.endsWith('(')) text = text.slice(0, -1);
    else if (text.startsWith(')')) text = text.slice(1);
    else return text;
    text = text.replace(EDGE_SEPARATORS, '');
  }
}
