import { describe, expect, it } from 'vitest';
import { resumeSchema, type ParsedResume } from '../domain/resume/resume';
import { JOB_LIMITS, listResumeLines, matchResumeToJob } from './match-resume-to-job';

const parsed: ParsedResume = {
  resume: resumeSchema.parse({
    basics: { name: 'Fulana de Tal', label: 'Analista de Dados' },
    work: [
      {
        position: 'Analista de BI',
        name: 'Distribuidora Exemplo (fictícia)',
        highlights: [
          'Relatórios de vendas no Power BI com SQL',
          'Controle de estoque em planilhas',
        ],
      },
    ],
    skills: [{ name: 'Habilidades', keywords: ['SQL', 'Painéis gerenciais'] }],
  }),
  unclassified: [],
};

const JOB = `Requisitos:
- SQL
- Power BI
- Excel
Diferenciais:
- Tableau
`;

describe('matchResumeToJob', () => {
  it('scores the resume and lists each term with its status', () => {
    const outcome = matchResumeToJob(parsed, JOB);
    if (!outcome.ok) throw new Error(outcome.error);
    const { report } = outcome;

    // SQL have (2) + Power BI have (2) + Excel synonym (1) + Tableau missing (0) of 7 → 71.
    expect(report.score).toBe(71);
    expect(report.terms.map((t) => [t.label, t.importance, t.status, t.resumeLabel])).toEqual([
      ['SQL', 'required', 'have', undefined],
      ['Power BI', 'required', 'have', undefined],
      ['Excel', 'required', 'synonym', 'planilhas'],
      ['Tableau', 'nice', 'missing', undefined],
    ]);
  });

  it('marks every term it found in the resume, in order, line by line', () => {
    const outcome = matchResumeToJob(parsed, JOB);
    if (!outcome.ok) throw new Error(outcome.error);
    const highlights = outcome.report.resume.find((line) => line.text.includes('Power BI'));
    expect(highlights?.section).toBe('work');
    expect(
      highlights?.marks.map((m) => [highlights.text.slice(m.start, m.end), m.status, m.termId]),
    ).toEqual([
      ['Power BI', 'have', 'power bi'],
      ['SQL', 'have', 'sql'],
    ]);
  });

  it('gives 100 when every term is there and 0 when none is', () => {
    const full = matchResumeToJob(parsed, 'SQL e Power BI');
    const none = matchResumeToJob(parsed, 'Kubernetes e Docker');
    expect(full.ok && full.report.score).toBe(100);
    expect(none.ok && none.report.score).toBe(0);
  });

  it('is deterministic: the same input always gives the same report', () => {
    expect(matchResumeToJob(parsed, JOB)).toEqual(matchResumeToJob(parsed, JOB));
  });

  it('explains why there is no score', () => {
    expect(matchResumeToJob(parsed, '')).toEqual({ ok: false, error: 'job-empty' });
    expect(matchResumeToJob(parsed, 'x'.repeat(JOB_LIMITS.maxCharacters + 1))).toEqual({
      ok: false,
      error: 'job-too-long',
    });
    expect(matchResumeToJob(parsed, 'Buscamos pessoas legais.')).toEqual({
      ok: false,
      error: 'no-terms',
    });
  });
});

describe('listResumeLines', () => {
  it('gives the same lines as the comparison, with nothing marked', () => {
    const outcome = matchResumeToJob(parsed, JOB);
    if (!outcome.ok) throw new Error(outcome.error);
    expect(listResumeLines(parsed)).toEqual(
      outcome.report.resume.map((line) => ({ ...line, marks: [] })),
    );
  });
});
