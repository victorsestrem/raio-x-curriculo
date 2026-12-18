import { describe, expect, it } from 'vitest';
import { fold, isBullet, stripBullet, trimSeparators } from './text';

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
