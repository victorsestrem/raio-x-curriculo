import { describe, expect, it } from 'vitest';
import { compactKey, normalizeWord, phraseKey, singularize, tokenize } from './normalize';

describe('tokenize', () => {
  it('keeps symbols that are part of a name and drops sentence punctuation', () => {
    const raws = tokenize('Domínio de C#, C++ e Node.js. Também ASP.NET!').map((t) => t.raw);
    expect(raws).toEqual(['Domínio', 'de', 'C#', 'C++', 'e', 'Node.js', 'Também', 'ASP.NET']);
  });

  it('records where each word sits in the line', () => {
    const [first, second] = tokenize('  Power BI');
    expect(first).toMatchObject({ raw: 'Power', start: 2, end: 7, key: 'power' });
    expect(second).toMatchObject({ raw: 'BI', start: 8, end: 10, key: 'bi' });
  });

  it('keeps a leading dot before a letter, as in ".NET", but not after a sentence', () => {
    expect(tokenize('Experiência em .NET e C#. Também').map((t) => t.raw)).toEqual([
      'Experiência',
      'em',
      '.NET',
      'e',
      'C#',
      'Também',
    ]);
    expect(compactKey(tokenize('.NET'))).toBe('.net');
    expect(tokenize('etc...Python').map((t) => t.raw)).toEqual(['etc', 'Python']);
  });

  it('splits on hyphens and slashes, so "Power-BI" and "CI/CD" become words', () => {
    expect(tokenize('Power-BI CI/CD').map((t) => t.key)).toEqual(['power', 'bi', 'ci', 'cd']);
  });
});

describe('normalizeWord', () => {
  it('lowercases, removes accents and takes the singular', () => {
    expect(normalizeWord('Painéis')).toBe('painel');
    expect(normalizeWord('Negociações')).toBe('negociacao');
    expect(normalizeWord('Dashboards')).toBe('dashboard');
    expect(normalizeWord('Gerenciais')).toBe('gerencial');
    expect(normalizeWord('Desenvolvedores')).toBe('desenvolvedor');
    expect(normalizeWord('Technologies')).toBe('technology');
  });
});

describe('singularize', () => {
  it('leaves short words, words with symbols and words that only look plural alone', () => {
    for (const word of ['aws', 'sas', 'c++', 's3', 'business', 'status', 'analysis']) {
      expect(singularize(word)).toBe(word);
    }
  });

  it('gives both sides of a comparison the same stem', () => {
    expect(singularize('vendas')).toBe(singularize('venda'));
    expect(singularize('opcoes')).toBe('opcao');
  });
});

describe('phrase keys', () => {
  it('joins words with a space, or glues them without spaces and dots', () => {
    const tokens = tokenize('Power BI');
    expect(phraseKey(tokens)).toBe('power bi');
    expect(compactKey(tokens)).toBe('powerbi');
    expect(compactKey(tokenize('Node.js'))).toBe('nodejs');
  });
});
