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

/** Removes separator characters and spaces left at either end after a piece was cut out. */
export function trimSeparators(value: string): string {
  return value.replace(/^[\s|·•,;:()–—-]+|[\s|·•,;:()–—-]+$/gu, '');
}
