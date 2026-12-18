import { describe, expect, it } from 'vitest';
import { breakLongLines, fold, isBullet, stripBullet, trimSeparators } from './text';

describe('fold', () => {
  it('lowercases, removes accents and collapses spaces', () => {
    expect(fold('  Experiência   Profissional: ')).toBe('experiencia profissional:');
  });
});

describe('bullets', () => {
  it.each([['• Painel'], ['- Painel'], ['* Painel'], ['– Painel']])(
    'sees %j as a bullet',
    (line) => {
      expect(isBullet(line)).toBe(true);
      expect(stripBullet(line)).toBe('Painel');
    },
  );

  it('does not take a hyphenated word for a bullet', () => {
    expect(isBullet('Front-end')).toBe(false);
  });
});

describe('trimSeparators', () => {
  it.each([
    ['  — Loja Exemplo (fictícia) | ', 'Loja Exemplo (fictícia)'],
    ['(Example Corp', 'Example Corp'],
    ['Example Corp)', 'Example Corp'],
    ['Inglês (', 'Inglês'],
    [') Inglês', 'Inglês'],
    ['(fictícia)', '(fictícia)'],
    [', ; |', ''],
  ])('trims %j to %j', (input, expected) => {
    expect(trimSeparators(input)).toBe(expected);
  });
});

describe('trimSeparators on a hostile line', () => {
  it.each([
    ['blanks', `${' '.repeat(200_000)}x`],
    ['open parentheses', '('.repeat(200_000)],
    ['separators', `x${' |'.repeat(100_000)}y`],
  ])('stays fast with 200 thousand %s', (_, line) => {
    const started = performance.now();
    trimSeparators(line);
    expect(performance.now() - started).toBeLessThan(1_000);
  });
});

describe('breakLongLines', () => {
  it('breaks at the last space before the limit and drops no text', () => {
    expect(breakLongLines(['aaa bbb ccc', 'curta'], 7)).toEqual(['aaa bbb', 'ccc', 'curta']);
  });

  it('cuts at the limit when a line has no space', () => {
    expect(breakLongLines(['abcdefghij'], 4)).toEqual(['abcd', 'efgh', 'ij']);
  });

  it('keeps every character of a long line', () => {
    const line = 'palavra '.repeat(1_000).trim();
    const pieces = breakLongLines([line], 100);
    expect(pieces.every((piece) => piece.length <= 100)).toBe(true);
    expect(pieces.join(' ')).toBe(line);
  });
});
