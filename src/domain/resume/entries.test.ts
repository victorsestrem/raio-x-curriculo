import { describe, expect, it } from 'vitest';
import { groupEntries, splitFields, splitTitle } from './entries';

describe('groupEntries', () => {
  it('reads title, company and dates from one line', () => {
    const entries = groupEntries([
      'Analista de BI — Distribuidora Exemplo (fictícia) | 03/2021 – 08/2024',
      '• Relatórios de vendas no Power BI',
      '• Migração de 40 tabelas para o BigQuery',
      'Assistente de Dados — Loja Exemplo (fictícia) | 2019 – 2021',
      '- Planilhas de estoque',
    ]);
    expect(entries).toEqual([
      {
        titles: ['Analista de BI', 'Distribuidora Exemplo (fictícia)'],
        dates: { startDate: '2021-03', endDate: '2024-08', current: false },
        highlights: ['Relatórios de vendas no Power BI', 'Migração de 40 tabelas para o BigQuery'],
        prose: [],
      },
      {
        titles: ['Assistente de Dados', 'Loja Exemplo (fictícia)'],
        dates: { startDate: '2019', endDate: '2021', current: false },
        highlights: ['Planilhas de estoque'],
        prose: [],
      },
    ]);
  });

  it('reads title and company on their own lines above the dates', () => {
    const entries = groupEntries([
      'Senior Data Analyst',
      'Example Outfitters',
      'Mar 2021 – Present',
      'Owned the weekly revenue dashboard used by 40 managers.',
      'Data Analyst',
      'Example Logistics',
      'Jun 2018 – Feb 2021',
    ]);
    expect(entries.map((entry) => entry.titles)).toEqual([
      ['Senior Data Analyst', 'Example Outfitters'],
      ['Data Analyst', 'Example Logistics'],
    ]);
    expect(entries[0]?.prose).toEqual(['Owned the weekly revenue dashboard used by 40 managers.']);
    expect(entries[0]?.dates?.current).toBe(true);
  });

  it('does not open an entry for a sentence that mentions a year', () => {
    const entries = groupEntries([
      'Analista — Exemplo (fictícia) | 2020 – atual',
      'Reduzi o custo de frete em 12% em 2022.',
    ]);
    expect(entries).toHaveLength(1);
    expect(entries[0]?.prose).toEqual(['Reduzi o custo de frete em 12% em 2022.']);
  });

  it('keeps undated text as an entry instead of dropping it', () => {
    expect(groupEntries(['Universidade Exemplo (fictícia)'])).toEqual([
      { titles: ['Universidade Exemplo (fictícia)'], highlights: [], prose: [] },
    ]);
  });
});

describe('splitTitle', () => {
  it.each([
    [
      'Analista de BI, Distribuidora Exemplo (fictícia)',
      ['Analista de BI', 'Distribuidora Exemplo (fictícia)'],
    ],
    ['Software Engineer at Example Corp', ['Software Engineer', 'Example Corp']],
    ['Product Designer | Example Studio', ['Product Designer', 'Example Studio']],
    ['Gerente na Loja Exemplo (fictícia)', ['Gerente', 'Loja Exemplo (fictícia)']],
  ])('splits %j', (line, expected) => {
    expect(splitTitle(line)).toEqual(expected);
  });

  it('leaves "at" inside a school name when only splitting fields', () => {
    expect(splitFields('B.S. in Computer Science, University of Example at Springfield')).toEqual([
      'B.S. in Computer Science',
      'University of Example at Springfield',
    ]);
  });
});

describe('groupEntries — text with a label', () => {
  it.each([
    [
      'Technologies: Go, Kafka, PostgreSQL',
      'Developer — Beta | 2016 – 2019',
      ['Developer', 'Beta'],
    ],
    ['Tecnologias: Go, Kafka', 'Desenvolvedora — Beta | 2016 – 2019', ['Desenvolvedora', 'Beta']],
    ['Stack: Go', 'Desenvolvedora', ['Desenvolvedora', 'Beta']],
  ])('leaves "%s" with the job above', (label, title, titles) => {
    const below = title.includes('|') ? [title] : [title, 'Beta', '2016 – 2019'];
    const [first, second] = groupEntries([
      'Engineer — Alfa | 2019 – 2021',
      '• Built the billing system',
      label,
      ...below,
    ]);
    expect([...(first?.highlights ?? []), ...(first?.prose ?? [])]).toEqual([
      'Built the billing system',
      label,
    ]);
    expect(second?.titles).toEqual(titles);
  });

  it('still reads a title written with labels, or right above its dates', () => {
    const titles = (...lines: string[]) =>
      groupEntries(['Gerente — Alfa | 2019 – 2021', '• Metas', ...lines])[1]?.titles;
    expect(titles('Empresa: Beta', 'Cargo: Vendedora', 'Período: 2016 a 2019')).toEqual([
      'Empresa: Beta',
      'Cargo: Vendedora',
    ]);
    expect(titles('Vendedora: Beta', '2016 – 2019')).toEqual(['Vendedora: Beta']);
  });
});

describe('groupEntries — order and jobs without dates', () => {
  it('keeps the text below a bullet below it', () => {
    const [job] = groupEntries([
      'Engineer — Alfa | 2019 – 2021',
      'Payments team.',
      '• First bullet',
      'A paragraph between them.',
      '• Second bullet',
    ]);
    expect(job?.prose).toEqual(['Payments team.']);
    expect(job?.highlights).toEqual(['First bullet', 'A paragraph between them.', 'Second bullet']);
  });

  it('opens a job without dates after the bullets of another one', () => {
    expect(
      groupEntries([
        'Desenvolvedora — Empresa X',
        '• Fiz coisas',
        'Estagiária — Empresa Y',
        '• Auxiliei o time',
        'Aprendiz — Empresa Z | 2010 – 2011',
        '• Arquivo',
      ]).map(({ titles, highlights }) => [...titles, ...highlights]),
    ).toEqual([
      ['Desenvolvedora', 'Empresa X', 'Fiz coisas'],
      ['Estagiária', 'Empresa Y', 'Auxiliei o time'],
      ['Aprendiz', 'Empresa Z', 'Arquivo'],
    ]);
  });
});
