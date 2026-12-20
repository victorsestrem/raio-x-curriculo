import { describe, expect, it } from 'vitest';
import { extractJobTerms, type JobTerm } from './job-terms';
import { matchTerms } from './match';

function jobTerms(text: string): readonly JobTerm[] {
  const result = extractJobTerms(text);
  if (!result.ok) throw new Error(result.error);
  return result.terms;
}

describe('matchTerms', () => {
  it('finds a term written the same way: have', () => {
    const [match] = matchTerms(jobTerms('Power BI'), ['Relatórios no PowerBI']);
    expect(match).toMatchObject({ status: 'have' });
    expect(match?.occurrences).toEqual([{ line: 0, start: 14, end: 21, status: 'have' }]);
  });

  it('finds another name of the same group: have under another name', () => {
    const [match] = matchTerms(jobTerms('Excel'), ['Controle em planilhas']);
    expect(match).toMatchObject({ status: 'synonym', resumeLabel: 'planilhas' });
    expect(match?.occurrences).toEqual([{ line: 0, start: 12, end: 21, status: 'synonym' }]);
  });

  it.each([
    ['Requisitos: Excel', 'Excel avançado'],
    ['Requisitos: SQL', 'Escrevo consultas SQL'],
    ['Requisitos: Oracle', 'Banco de dados Oracle'],
  ])('counts the job\'s own word inside a longer name as have: %s × %s', (job, resume) => {
    const [match] = matchTerms(jobTerms(job), [resume]);
    expect(match?.status).toBe('have');
    expect(match?.occurrences.map((o) => o.status)).toEqual(['have']);
  });

  it('keeps a longer name the resume lacks as another name: Excel avançado × Excel', () => {
    const [match] = matchTerms(jobTerms('Excel avançado'), ['Excel']);
    expect(match).toMatchObject({ status: 'synonym', resumeLabel: 'Excel' });
  });

  it('crosses languages through the table: "dashboards" and "painéis"', () => {
    const [match] = matchTerms(jobTerms('Dashboards'), ['Painéis gerenciais de estoque']);
    expect(match).toMatchObject({ status: 'synonym', resumeLabel: 'Painéis gerenciais' });
  });

  it('reports a term the resume does not mention: missing', () => {
    const [match] = matchTerms(jobTerms('Tableau'), ['Power BI e SQL']);
    expect(match).toEqual(expect.objectContaining({ status: 'missing', occurrences: [] }));
  });

  it('prefers have over another name when the resume has both', () => {
    const [match] = matchTerms(jobTerms('Excel'), ['Planilhas', 'Excel']);
    expect(match?.status).toBe('have');
    expect(match?.occurrences.map((o) => o.status)).toEqual(['synonym', 'have']);
  });

  it('matches terms found outside the table by their exact word', () => {
    const [match] = matchTerms(jobTerms('Experiência com HANA'), ['Projetos em SAP HANA']);
    expect(match).toMatchObject({ status: 'have' });
  });

  it('scans a 200 thousand character resume in under a second', () => {
    const terms = jobTerms('SQL, Power BI, Python, Tableau, AWS, Excel, dashboards e inglês');
    const lines = Array.from({ length: 2_000 }, (_, i) =>
      `Linha ${String(i)} com SQL e planilhas `.repeat(4),
    );
    const started = performance.now();
    const matches = matchTerms(terms, lines);
    expect(performance.now() - started).toBeLessThan(1_000);
    expect(matches.find((m) => m.term.id === 'sql')?.occurrences).toHaveLength(8_000);
  });
});
