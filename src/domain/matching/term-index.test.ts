import { describe, expect, it } from 'vitest';
import { buildIndex, findTerms } from './term-index';
import { TERM_GROUPS, type TermGroup } from './term-table';

const index = buildIndex(TERM_GROUPS);
const ids = (line: string) => findTerms(line, index).map((hit) => hit.ref.group.id);

describe('findTerms', () => {
  it('meets the spaced, hyphenated and glued spellings of a name', () => {
    for (const line of ['Power BI', 'power-bi', 'PowerBI', 'POWER BI']) {
      expect(ids(line)).toEqual(['power bi']);
    }
    expect(ids('NodeJS e Node.js')).toEqual(['node.js', 'node.js']);
  });

  it('prefers the longest term and never overlaps', () => {
    const hits = findTerms('Excel avançado e banco de dados Oracle', index);
    expect(hits.map((hit) => [hit.raw, hit.ref.group.id, hit.ref.name])).toEqual([
      ['Excel avançado', 'excel avançado', 0],
      ['banco de dados Oracle', 'oracle', 1],
    ]);
  });

  it('returns the exact range of the words in the line', () => {
    const [hit] = findTerms('Relatórios no Power BI.', index);
    expect(hit).toMatchObject({ raw: 'Power BI', start: 14, end: 22 });
  });

  it('reads ".NET" as the platform and never the plain word "net"', () => {
    expect(ids('APIs em .NET Core e .NET')).toEqual(['.net', '.net']);
    expect(ids('net revenue')).toEqual([]);
  });

  it('matches short ambiguous names only when written exactly', () => {
    expect(ids('React e Swift, com IA e ML; PO do time')).toEqual([
      'React',
      'Swift',
      'inteligência artificial',
      'machine learning',
      'product manager',
    ]);
    expect(ids('react quickly; a swift reply; ele ia; po de café; ml de água')).toEqual([]);
    expect(ids('ReactJS e react.js')).toEqual(['React', 'React']);
  });

  it('does not glue ordinary words into a term', () => {
    // "no de" must not become "node"; "go" alone is not Golang.
    expect(ids('Trabalho no de setor; go to market')).toEqual([]);
  });

  it('finds plural and accented forms through normalization', () => {
    expect(ids('Painéis gerenciais e indicadores')).toEqual(['dashboards', 'kpis']);
  });

  it('keeps the first group when two share a spelling', () => {
    const a: TermGroup = { id: 'a', category: 'other', names: [['same']] };
    const b: TermGroup = { id: 'b', category: 'other', names: [['same']] };
    expect(findTerms('same', buildIndex([a, b])).map((hit) => hit.ref.group.id)).toEqual(['a']);
  });
});
