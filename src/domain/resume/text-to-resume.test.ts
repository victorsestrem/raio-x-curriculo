import { describe, expect, it } from 'vitest';
import { textToResume } from './text-to-resume';

const brazilian = `
Marina Teles
Analista de Dados
Porto Alegre, RS | (51) 99876-5432 | marina.teles@exemplo.com.br
linkedin.com/in/marina-teles-exemplo

Resumo
Analista com 5 anos de experiência em BI e varejo.

Experiência Profissional
Analista de BI — Distribuidora Pampa | mar/2021 – atual
• Relatórios de vendas no Power BI para a área comercial
• Migração de 40 tabelas do Oracle para o BigQuery
Assistente de Dados
Loja Sul Atacado
03/2019 a 02/2021
• Controle semanal de estoque em Excel

Formação
Bacharelado em Estatística — Universidade Federal do Sul | 2015 – 2019

Habilidades
SQL, Power BI, Excel avançado, Python
Ferramentas: BigQuery, Looker Studio

Idiomas
Inglês — intermediário
Espanhol (básico)

Interesses
Corrida e xadrez
`;

const american = `
Jordan Avery
Senior Software Engineer
Austin, TX · +1 512-555-0147 · jordan.avery@example.com · github.com/jordan-avery-example

PROFESSIONAL SUMMARY
Backend engineer focused on payments and reliability.

EXPERIENCE
Senior Software Engineer at Northwind Payments
Mar 2021 – Present
- Cut checkout latency by 35% by moving fraud checks off the request path
Software Engineer, Contoso Freight
Jun 2017 – Feb 2021
- Built the shipment tracking API used by 300 carriers

EDUCATION
B.S. in Computer Science, University of Texas at Austin
2013 – 2017

SKILLS
Languages: Go, TypeScript, Python
Infrastructure: AWS, Kubernetes, PostgreSQL

CERTIFICATIONS
AWS Certified Solutions Architect — Amazon Web Services, 2022

PROJECTS
Ledger Lite — open source double-entry ledger in Go
`;

const lines = (text: string) => text.split('\n');

describe('textToResume — Brazilian resume', () => {
  const { resume, unclassified } = textToResume(lines(brazilian));

  it('reads name, headline and contact', () => {
    expect(resume.basics).toEqual({
      name: 'Marina Teles',
      label: 'Analista de Dados',
      email: 'marina.teles@exemplo.com.br',
      phone: '(51) 99876-5432',
      location: { city: 'Porto Alegre', region: 'RS' },
      summary: 'Analista com 5 anos de experiência em BI e varejo.',
      profiles: [
        {
          network: 'LinkedIn',
          username: 'marina-teles-exemplo',
          url: 'https://linkedin.com/in/marina-teles-exemplo',
        },
      ],
    });
  });

  it('reads both jobs, with dates and bullets', () => {
    expect(resume.work).toEqual([
      {
        position: 'Analista de BI',
        name: 'Distribuidora Pampa',
        startDate: '2021-03',
        highlights: [
          'Relatórios de vendas no Power BI para a área comercial',
          'Migração de 40 tabelas do Oracle para o BigQuery',
        ],
      },
      {
        position: 'Assistente de Dados',
        name: 'Loja Sul Atacado',
        startDate: '2019-03',
        endDate: '2021-02',
        highlights: ['Controle semanal de estoque em Excel'],
      },
    ]);
  });

  it('reads the degree', () => {
    expect(resume.education).toEqual([
      {
        institution: 'Universidade Federal do Sul',
        area: 'Estatística',
        studyType: 'Bacharelado',
        startDate: '2015',
        endDate: '2019',
      },
    ]);
  });

  it('reads plain and labeled skill lists', () => {
    expect(resume.skills).toEqual([
      { name: 'SQL', keywords: [] },
      { name: 'Power BI', keywords: [] },
      { name: 'Excel avançado', keywords: [] },
      { name: 'Python', keywords: [] },
      { name: 'Ferramentas', keywords: ['BigQuery', 'Looker Studio'] },
    ]);
  });

  it('reads languages with their level', () => {
    expect(resume.languages).toEqual([
      { language: 'Inglês', fluency: 'intermediário' },
      { language: 'Espanhol', fluency: 'básico' },
    ]);
  });

  it('keeps a section it does not model instead of dropping it', () => {
    expect(unclassified).toEqual([{ heading: 'Interesses', lines: ['Corrida e xadrez'] }]);
  });
});

describe('textToResume — American resume', () => {
  const { resume } = textToResume(lines(american));

  it('reads name, headline and contact on one line', () => {
    expect(resume.basics.name).toBe('Jordan Avery');
    expect(resume.basics.label).toBe('Senior Software Engineer');
    expect(resume.basics.email).toBe('jordan.avery@example.com');
    expect(resume.basics.location).toEqual({ city: 'Austin', region: 'TX' });
    expect(resume.basics.profiles.map((profile) => profile.network)).toEqual(['GitHub']);
  });

  it('reads "Title at Company" and "Title, Company"', () => {
    expect(
      resume.work.map(({ position, name, startDate, endDate }) => ({
        position,
        name,
        startDate,
        endDate,
      })),
    ).toEqual([
      {
        position: 'Senior Software Engineer',
        name: 'Northwind Payments',
        startDate: '2021-03',
        endDate: undefined,
      },
      {
        position: 'Software Engineer',
        name: 'Contoso Freight',
        startDate: '2017-06',
        endDate: '2021-02',
      },
    ]);
  });

  it('reads the degree type and the school', () => {
    expect(resume.education[0]).toMatchObject({
      institution: 'University of Texas at Austin',
      area: 'Computer Science',
      studyType: 'B.S.',
      startDate: '2013',
      endDate: '2017',
    });
  });

  it('reads certificates and projects', () => {
    expect(resume.certificates).toEqual([
      { name: 'AWS Certified Solutions Architect', issuer: 'Amazon Web Services', date: '2022' },
    ]);
    expect(resume.projects).toEqual([
      { name: 'Ledger Lite', description: 'open source double-entry ledger in Go', highlights: [] },
    ]);
  });

  it('counts labeled skills by keyword', () => {
    expect(resume.skills).toEqual([
      { name: 'Languages', keywords: ['Go', 'TypeScript', 'Python'] },
      { name: 'Infrastructure', keywords: ['AWS', 'Kubernetes', 'PostgreSQL'] },
    ]);
  });
});

describe('textToResume — edge cases', () => {
  it('keeps header lines it cannot place', () => {
    const { resume, unclassified } = textToResume([
      'Ana Souza',
      'Desenvolvedora',
      'Disponível para viagens e mudança de cidade',
    ]);
    expect(resume.basics.name).toBe('Ana Souza');
    expect(unclassified).toEqual([{ lines: ['Disponível para viagens e mudança de cidade'] }]);
  });

  it('returns an empty resume for empty text', () => {
    const { resume, unclassified } = textToResume([]);
    expect(resume.work).toEqual([]);
    expect(resume.basics).toEqual({ profiles: [] });
    expect(unclassified).toEqual([]);
  });

  it('drops the same skill written twice', () => {
    const { resume } = textToResume(['Skills', 'SQL, Python', 'sql']);
    expect(resume.skills.map((skill) => skill.name)).toEqual(['SQL', 'Python']);
  });
});
