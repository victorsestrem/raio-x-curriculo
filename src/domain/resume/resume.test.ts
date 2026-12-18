import { describe, expect, it } from 'vitest';
import { isoDateSchema, resumeSchema } from './resume';

describe('resumeSchema', () => {
  it('accepts a complete resume in JSON Resume shape', () => {
    const resume = {
      basics: {
        name: 'Fulana de Tal',
        label: 'Analista de Dados',
        email: 'fulana@example.com',
        phone: '(11) 90000-0000',
        location: { city: 'Porto Alegre', region: 'RS', countryCode: 'BR' },
        profiles: [{ network: 'LinkedIn', url: 'https://linkedin.com/in/fulana-de-tal-example' }],
      },
      work: [
        {
          name: 'Distribuidora Exemplo (fictícia)',
          position: 'Analista de BI',
          startDate: '2021-03',
          highlights: ['Relatórios no Power BI'],
        },
      ],
      education: [
        { institution: 'Universidade Exemplo (fictícia)', area: 'Estatística', endDate: '2020' },
      ],
      skills: [{ name: 'SQL', keywords: [] }],
      languages: [{ language: 'Inglês', fluency: 'Intermediário' }],
      projects: [{ name: 'Painel de estoque', highlights: [] }],
      certificates: [{ name: 'Power BI Data Analyst', issuer: 'Example Corp', date: '2023-05' }],
    };
    expect(resumeSchema.parse(resume)).toEqual(resume);
  });

  it('fills every list and the basics when they are missing', () => {
    expect(resumeSchema.parse({})).toEqual({
      basics: { profiles: [] },
      work: [],
      education: [],
      skills: [],
      languages: [],
      projects: [],
      certificates: [],
    });
  });

  it('leaves optional fields out instead of filling them with empty strings', () => {
    const { work } = resumeSchema.parse({ work: [{ position: 'Analista' }] });
    expect(work[0]).toEqual({ position: 'Analista', highlights: [] });
  });

  it.each([
    ['an invalid e-mail', { basics: { email: 'not-an-email' } }],
    ['an empty name', { basics: { name: '   ' } }],
    ['a skill without a name', { skills: [{ keywords: ['SQL'] }] }],
    ['a date in Brazilian order', { work: [{ startDate: '03/2021' }] }],
    ['a lowercase country code', { basics: { location: { countryCode: 'br' } } }],
  ])('rejects %s', (_label, input) => {
    expect(resumeSchema.safeParse(input).success).toBe(false);
  });
});

describe('isoDateSchema', () => {
  it.each([['2021'], ['2021-03'], ['2021-03-15']])('accepts %j', (value) => {
    expect(isoDateSchema.safeParse(value).success).toBe(true);
  });

  it.each([['2021-13'], ['21-03'], ['2021-3'], ['2021-02-32']])('rejects %j', (value) => {
    expect(isoDateSchema.safeParse(value).success).toBe(false);
  });
});
