import { describe, expect, it } from 'vitest';
import { textToResume } from './text-to-resume';
import { joinWrappedLines } from './wrapped-lines';

describe('joinWrappedLines — bullets', () => {
  it('joins a bullet of two and of three lines', () => {
    expect(
      joinWrappedLines([
        '• Cut checkout latency by 35% by moving fraud checks off',
        'the request path',
        '• Led the migration of 12 payment services to a new',
        'Kubernetes cluster, with no downtime for the stores',
        'and half of the cost',
      ]),
    ).toEqual([
      '• Cut checkout latency by 35% by moving fraud checks off the request path',
      '• Led the migration of 12 payment services to a new Kubernetes cluster, with no downtime for the stores and half of the cost',
    ]);
  });

  it('does not swallow the job that comes after the bullet', () => {
    const lines = [
      '• Built the shipment tracking API used by 300 carriers',
      'Software Engineer at Example Logistics',
      'Jun 2016 – Feb 2021',
      '• Kept the old billing system running for the whole company',
      'Analista de Dados',
      'Mercado Exemplo (fictícia)',
      '03/2014 – 05/2016',
    ];
    expect(joinWrappedLines(lines)).toEqual(lines);
  });

  it('tells the end of a bullet from the title right below it', () => {
    expect(
      joinWrappedLines([
        '• Moved every one of the payment services of the group to',
        'Kubernetes',
        'Software Engineer at Example Logistics',
        'Jun 2016 – Feb 2021',
      ]),
    ).toEqual([
      '• Moved every one of the payment services of the group to Kubernetes',
      'Software Engineer at Example Logistics',
      'Jun 2016 – Feb 2021',
    ]);
  });

  it('leaves a new paragraph after a bullet alone', () => {
    for (const paragraph of [
      ['• Relatórios semanais de vendas para toda a área comercial.', 'Também cuidei do estoque.'],
      ['• Relatórios semanais de vendas para toda a área comercial', 'Tecnologias: SQL e Excel'],
      // A short line did not reach the margin, so the next one is not its continuation.
      ['• Relatórios de vendas', 'Promovida em um ano para a equipe nacional de dados'],
    ]) {
      expect(joinWrappedLines(paragraph)).toEqual(paragraph);
    }
  });

  it('keeps a year in the middle of a wrapped sentence inside the bullet', () => {
    expect(
      joinWrappedLines([
        '• Reduced the shipping cost of the whole company by 12%',
        'in 2022 alone',
      ]),
    ).toEqual(['• Reduced the shipping cost of the whole company by 12% in 2022 alone']);
  });
});

describe('joinWrappedLines — words broken in two', () => {
  it('keeps the hyphen that was already in the word', () => {
    expect(joinWrappedLines(['• Campanhas de e-', 'mail para 40 mil clientes'])).toEqual([
      '• Campanhas de e-mail para 40 mil clientes',
    ]);
    expect(joinWrappedLines(['• Biblioteca de componentes front-', 'end'])).toEqual([
      '• Biblioteca de componentes front-end',
    ]);
  });

  it('removes a soft hyphen, which is not part of the word', () => {
    expect(joinWrappedLines(['• Trabalho em equi\u00ad', 'pe'])).toEqual(['• Trabalho em equipe']);
  });
});

describe('joinWrappedLines — other sections', () => {
  it('joins a wrapped skill list and leaves short lists alone', () => {
    const { resume } = textToResume([
      'Habilidades',
      'Ferramentas: BigQuery, Looker Studio, Power BI, Excel',
      'avançado, Tableau,',
      'Metabase',
      'Python',
      'sql',
    ]);
    expect(resume.skills).toEqual([
      {
        name: 'Ferramentas',
        keywords: [
          'BigQuery',
          'Looker Studio',
          'Power BI',
          'Excel avançado',
          'Tableau',
          'Metabase',
        ],
      },
      { name: 'Python', keywords: [] },
      { name: 'sql', keywords: [] },
    ]);
  });

  it('joins the name of a course that breaks in two', () => {
    const { resume } = textToResume([
      'Formação',
      'Tecnólogo em Análise e Desenvolvimento de',
      'Sistemas — Faculdade Exemplo (fictícia)',
      '2019 – 2021',
    ]);
    expect(resume.education[0]).toMatchObject({
      studyType: 'Tecnólogo',
      area: 'Análise e Desenvolvimento de Sistemas',
      institution: 'Faculdade Exemplo (fictícia)',
    });
  });

  it('does not turn the end of a project bullet into another project', () => {
    const { resume } = textToResume([
      'Projects',
      'Ledger Lite — open source ledger',
      '• Double-entry bookkeeping for small teams that work',
      'with several currencies',
    ]);
    expect(resume.projects).toHaveLength(1);
    expect(resume.projects[0]?.highlights).toEqual([
      'Double-entry bookkeeping for small teams that work with several currencies',
    ]);
  });
});

it('takes the lines of a Word file as whole paragraphs', () => {
  const lines = [
    'Experience',
    'Engineer at Example | 2020',
    '• Built the tracking of',
    'the fleet',
  ];
  const highlights = (wholeParagraphs: boolean) =>
    textToResume(lines, { wholeParagraphs }).resume.work[0]?.highlights;
  expect(highlights(false)).toEqual(['Built the tracking of the fleet']);
  expect(highlights(true)).toEqual(['Built the tracking of', 'the fleet']);
});
