import { describe, expect, it } from 'vitest';
import { extractJobTerms, headingKind, JOB_TEXT_MAX_CHARACTERS, type JobTerm } from './job-terms';

const BR_JOB = `Analista de Dados Pleno — Distribuidora Exemplo (fictícia)

Responsabilidades:
- Construir dashboards no Power BI para a diretoria
- Escrever consultas SQL em PostgreSQL

Requisitos:
- Excel avançado
- Inglês intermediário

Diferenciais:
- Python
- Certificação PMP

Benefícios:
- VR, VA e plano de saúde
- Gympass e Python Day
`;

const US_JOB = `Data Analyst at Example Corp

What you'll do
• Build Tableau dashboards and track KPIs.

Requirements
• 3+ years of SQL and Snowflake
• Experience with dbt and AWS

Nice to have
• Python or Pandas
• Spanish

About us
We value Looker users.
`;

function terms(text: string): readonly JobTerm[] {
  const result = extractJobTerms(text);
  if (!result.ok) throw new Error(result.error);
  return result.terms;
}

const summary = (text: string) => terms(text).map((term) => `${term.label}:${term.importance}`);

describe('extractJobTerms', () => {
  it('reads a Brazilian job: required, nice to have and ignored sections', () => {
    expect(summary(BR_JOB)).toEqual([
      'Analista de Dados:required',
      'dashboards:required',
      'Power BI:required',
      'consultas SQL:required',
      'PostgreSQL:required',
      'Excel avançado:required',
      'Inglês:required',
      'Python:nice',
      'PMP:nice',
    ]);
  });

  it('reads an American job, including an acronym the table does not know', () => {
    expect(summary(US_JOB)).toEqual([
      'Data Analyst:required',
      'Tableau:required',
      'dashboards:required',
      'KPIs:required',
      'SQL:required',
      'Snowflake:required',
      'AWS:required',
      'Python:nice',
      'Pandas:nice',
      'Spanish:nice',
    ]);
  });

  it('keeps unknown acronyms and tech names, but not grammar or job-ad words', () => {
    const labels = terms(
      'Experiência com SAP HANA, ITIL e Svelte.js. Contrato CLT ou PJ em SP.',
    ).map((term) => term.label);
    expect(labels).toEqual(['SAP', 'HANA', 'ITIL', 'Svelte.js']);
  });

  it('does not take Portuguese words in capitals or seniority words for acronyms', () => {
    expect(
      terms('Vaga JR ou PL: MUITO bom, ÓTIMO ambiente, NÃO exige MUITO. MUST have SQL.').map(
        (term) => term.label,
      ),
    ).toEqual(['SQL']);
  });

  it('does not guess acronyms in a line written in capitals', () => {
    expect(terms('VAGA PARA TIME DE DADOS EM SP')).toEqual([]);
  });

  it('marks one line as a plus when it says so, even under requirements', () => {
    expect(summary('Requisitos:\nSQL\nInglês será um diferencial\nNice to have: Docker')).toEqual([
      'SQL:required',
      'Inglês:nice',
      'Docker:nice',
    ]);
  });

  it('counts a term once, with its first label, and required wins over nice to have', () => {
    const result = terms('Diferenciais:\nPython\nRequisitos:\npython e Excel');
    expect(result.map((term) => `${term.label}:${term.importance}`)).toEqual([
      'Python:required',
      'Excel:required',
    ]);
  });

  it('remembers every name of a group the job used', () => {
    const [term] = terms('Dashboards e painéis gerenciais');
    expect(term?.id).toBe('dashboards');
    expect(term?.names).toEqual([0, 1]);
  });

  it('refuses empty and oversized text before running any rule', () => {
    expect(extractJobTerms('  \n ')).toEqual({ ok: false, error: 'empty' });
    expect(extractJobTerms('a'.repeat(JOB_TEXT_MAX_CHARACTERS + 1))).toEqual({
      ok: false,
      error: 'too-long',
    });
    expect(extractJobTerms('SQL '.repeat(JOB_TEXT_MAX_CHARACTERS / 4)).ok).toBe(true);
  });

  it('reads 200 thousand characters in under a second', () => {
    const paragraph = 'Experiência com SQL, Power BI, painéis e ETL em ambiente AWS. ';
    const huge = paragraph.repeat(Math.ceil(200_000 / paragraph.length));
    const oneLongLine = 'a'.repeat(200_000);
    const started = performance.now();
    const result = extractJobTerms(huge, { maxCharacters: Infinity });
    const longLine = extractJobTerms(oneLongLine, { maxCharacters: Infinity });
    const elapsed = performance.now() - started;
    expect(result.ok && result.terms.length).toBe(5);
    expect(longLine.ok && longLine.terms).toEqual([]);
    expect(elapsed).toBeLessThan(1_000);
  });
});

describe('headingKind', () => {
  it('recognizes headings in both languages, with markdown, bullets or a colon', () => {
    expect(headingKind('## Requisitos:')).toBe('required');
    expect(headingKind('REQUIREMENTS')).toBe('required');
    expect(headingKind('Diferenciais')).toBe('nice');
    expect(headingKind('**Nice to have**')).toBe('nice');
    expect(headingKind('Benefícios')).toBe('ignored');
    expect(headingKind("What you'll do")).toBe('neutral');
  });

  it('recognizes "Preferred Skills", "Desired Skills" and other plus headings', () => {
    expect(headingKind('Preferred Skills')).toBe('nice');
    expect(headingKind('Desired Skills:')).toBe('nice');
    expect(headingKind('Nice to have skills')).toBe('nice');
    expect(headingKind('Habilidades desejadas:')).toBe('nice');
    expect(headingKind('Desejável conhecimento em Python')).toBeUndefined();
    expect(summary('Requirements:\nSQL\nDesired Skills:\nPython')).toEqual([
      'SQL:required',
      'Python:nice',
    ]);
  });

  it('ignores ordinary lines and long lines', () => {
    expect(headingKind('Requisitos da vaga incluem SQL')).toBeUndefined();
    expect(headingKind(`Requisitos${' '.repeat(80)}`)).toBeUndefined();
  });
});
