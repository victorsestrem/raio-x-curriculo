import { describe, expect, it } from 'vitest';
import { buildResumeDocument } from '../export/resume-document';
import { resumeToLines } from '../matching/resume-lines';
import { textToResume } from './text-to-resume';

const brazilian = `
Fulana de Tal
Analista de Dados
Porto Alegre, RS | (11) 90000-0000 | fulana.de.tal@example.com
linkedin.com/in/fulana-de-tal-example

Resumo
Analista com 5 anos de experiência em BI e varejo.

Experiência Profissional
Analista de BI — Distribuidora Exemplo (fictícia) | mar/2021 – atual
• Relatórios de vendas no Power BI para a área comercial
• Migração de 40 tabelas do Oracle para o BigQuery
Assistente de Dados
Loja Exemplo (fictícia)
03/2019 a 02/2021
• Controle semanal de estoque em Excel

Formação
Bacharelado em Estatística — Universidade Exemplo (fictícia) | 2015 – 2019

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
John Doe
Senior Software Engineer
Austin, TX · (555) 555-0100 · john.doe@example.com · github.com/john-doe-example

PROFESSIONAL SUMMARY
Backend engineer focused on payments and reliability.

EXPERIENCE
Senior Software Engineer at Example Corp
Mar 2021 – Present
- Cut checkout latency by 35% by moving fraud checks off the request path
Software Engineer, Example Logistics
Jun 2017 – Feb 2021
- Built the shipment tracking API used by 300 carriers

EDUCATION
B.S. in Computer Science, University of Example at Springfield
2013 – 2017

SKILLS
Languages: Go, TypeScript, Python
Infrastructure: AWS, Kubernetes, PostgreSQL

CERTIFICATIONS
Example Certified Architect — Example Corp, 2022

PROJECTS
Ledger Lite — open source double-entry ledger in Go
`;

const lines = (text: string) => text.split('\n');

describe('textToResume — Brazilian resume', () => {
  const { resume, unclassified } = textToResume(lines(brazilian));

  it('reads name, headline and contact', () => {
    expect(resume.basics).toEqual({
      name: 'Fulana de Tal',
      label: 'Analista de Dados',
      email: 'fulana.de.tal@example.com',
      phone: '(11) 90000-0000',
      location: { city: 'Porto Alegre', region: 'RS' },
      summary: 'Analista com 5 anos de experiência em BI e varejo.',
      profiles: [
        {
          network: 'LinkedIn',
          username: 'fulana-de-tal-example',
          url: 'https://linkedin.com/in/fulana-de-tal-example',
        },
      ],
    });
  });

  it('reads both jobs, with dates and bullets', () => {
    expect(resume.work).toEqual([
      {
        position: 'Analista de BI',
        name: 'Distribuidora Exemplo (fictícia)',
        startDate: '2021-03',
        highlights: [
          'Relatórios de vendas no Power BI para a área comercial',
          'Migração de 40 tabelas do Oracle para o BigQuery',
        ],
      },
      {
        position: 'Assistente de Dados',
        name: 'Loja Exemplo (fictícia)',
        startDate: '2019-03',
        endDate: '2021-02',
        highlights: ['Controle semanal de estoque em Excel'],
      },
    ]);
  });

  it('reads the degree', () => {
    expect(resume.education).toEqual([
      {
        institution: 'Universidade Exemplo (fictícia)',
        area: 'Estatística',
        studyType: 'Bacharelado',
        degree: 'Bacharelado em Estatística',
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
    expect(resume.basics.name).toBe('John Doe');
    expect(resume.basics.label).toBe('Senior Software Engineer');
    expect(resume.basics.email).toBe('john.doe@example.com');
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
        name: 'Example Corp',
        startDate: '2021-03',
        endDate: undefined,
      },
      {
        position: 'Software Engineer',
        name: 'Example Logistics',
        startDate: '2017-06',
        endDate: '2021-02',
      },
    ]);
  });

  it('reads the degree type and the school', () => {
    expect(resume.education[0]).toMatchObject({
      institution: 'University of Example at Springfield',
      area: 'Computer Science',
      studyType: 'B.S.',
      startDate: '2013',
      endDate: '2017',
    });
  });

  it('reads certificates and projects', () => {
    expect(resume.certificates).toEqual([
      { name: 'Example Certified Architect', issuer: 'Example Corp', date: '2022' },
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
      'Beltrano da Silva',
      'Desenvolvedora',
      'Disponível para viagens e mudança de cidade',
    ]);
    expect(resume.basics.name).toBe('Beltrano da Silva');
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

describe('textToResume — text that has no field is kept', () => {
  it('keeps the city, the honors and the thesis of a course', () => {
    const { resume } = textToResume([
      'Education',
      'B.S. in Computer Science, University of Example, Austin, TX | 2012 – 2016',
      '• Thesis: Consensus in Small Clusters',
      '• GPA 3.9',
    ]);
    expect(resume.education).toEqual([
      expect.objectContaining({
        degree: 'B.S. in Computer Science',
        institution: 'University of Example',
        courses: ['Austin, TX', 'Thesis: Consensus in Small Clusters', 'GPA 3.9'],
      }),
    ]);
  });

  it('keeps the second phone, the second link and what is written beside the contact', () => {
    const { resume, unclassified } = textToResume([
      'Fulana de Tal',
      'Analista de Dados',
      'Rua Exemplo, 10 | Curitiba, PR | Tel: (11) 90000-0000 / (11) 3000-0000',
      'E-mail: fulana.de.tal@example.com | example.com | exemplo.org',
    ]);
    expect(resume.basics).toMatchObject({
      phone: '(11) 90000-0000',
      email: 'fulana.de.tal@example.com',
      url: 'https://example.com/',
    });
    const [left] = unclassified;
    expect(left?.lines.join('\n')).toContain('(11) 3000-0000');
    expect(left?.lines).toContain('Rua Exemplo, 10');
    expect(left?.lines).toContain('exemplo.org');
    expect(left?.lines).toHaveLength(3);
  });

  it('keeps a sentence of the skill list and a language it cannot read', () => {
    const sentence =
      'Liderança de equipes multidisciplinares em projetos de grande porte no varejo';
    const { resume, unclassified } = textToResume(
      ['Habilidades', 'SQL', sentence, 'Idiomas', 'Inglês (C1) fluente', 'Espanhol'],
      { wholeParagraphs: true },
    );
    expect(resume.skills.map((skill) => skill.name)).toEqual(['SQL']);
    expect(resume.languages).toEqual([{ language: 'Espanhol' }]);
    expect(unclassified).toEqual([
      { heading: 'Habilidades', lines: [sentence] },
      { heading: 'Idiomas', lines: ['Inglês (C1) fluente'] },
    ]);
  });

  it('keeps each bullet of the summary as a paragraph', () => {
    const { resume } = textToResume(['Resumo', '• 6 anos em varejo', '• SQL e Power BI']);
    expect(resume.basics.summary).toBe('6 anos em varejo\nSQL e Power BI');
  });

  it('reads the two dates of a project and leaves a year inside its text', () => {
    const { resume } = textToResume([
      'Projetos',
      'Painel de vendas — Power BI — 03/2021 – 08/2022',
      'Censo — análise dos dados de 2022 em Python',
    ]);
    expect(resume.projects).toEqual([
      {
        name: 'Painel de vendas',
        description: 'Power BI',
        startDate: '2021-03',
        endDate: '2022-08',
        highlights: [],
      },
      { name: 'Censo', description: 'análise dos dados de 2022 em Python', highlights: [] },
    ]);
  });

  it('gives the date below a certificate to it, and keeps a course with two dates as written', () => {
    const { resume, unclassified } = textToResume([
      'Cursos',
      'Curso Exemplo de SQL',
      '2023',
      'Curso Exemplo de BI | 2020 – 2021',
    ]);
    expect(resume.certificates).toEqual([{ name: 'Curso Exemplo de SQL', date: '2023' }]);
    expect(unclassified).toEqual([
      { heading: 'Cursos', lines: ['Curso Exemplo de BI | 2020 – 2021'] },
    ]);
  });

  it('does not take a CPF for a phone number', () => {
    const { resume } = textToResume(['Fulana de Tal', 'Analista de Dados', 'CPF: 00000000000']);
    expect(resume.basics.phone).toBeUndefined();
  });

  it('does not take the text under a job with no dates for its title', () => {
    const text = 'Atendimento a clientes e controle do caixa em três lojas do centro da cidade.';
    const { resume } = textToResume(['Experiência', 'Vendedora — Loja Exemplo (fictícia)', text]);
    expect(resume.work[0]).toMatchObject({ position: 'Vendedora', summary: text });
  });
});

describe('textToResume — lists and places that hold a comma', () => {
  it('does not cut an item at a comma inside parentheses', () => {
    const { resume } = textToResume([
      'Skills',
      'Languages: Go, Python; Tools: Excel (macros, VBA), Terraform',
      'Languages',
      'English (native), Portuguese (B2, conversational)',
    ]);
    expect(resume.skills).toEqual([
      { name: 'Languages', keywords: ['Go', 'Python'] },
      { name: 'Tools', keywords: ['Excel (macros, VBA)', 'Terraform'] },
    ]);
    expect(resume.languages).toEqual([
      { language: 'English', fluency: 'native' },
      { language: 'Portuguese', fluency: 'B2, conversational' },
    ]);
  });

  it('finds the degree below the school and its city', () => {
    const { resume } = textToResume([
      'Education',
      'University of Example, Austin, TX',
      'Master of Science in Computer Science, GPA: 3.8',
      '2015 – 2017',
    ]);
    expect(resume.education[0]).toMatchObject({
      institution: 'University of Example',
      degree: 'Master of Science in Computer Science',
      courses: ['Austin, TX, GPA: 3.8'],
    });
  });

  it('leaves the word before the dates out of the title, and paragraphs apart', () => {
    const { resume } = textToResume([
      'Experiência',
      'Loja Exemplo (fictícia)',
      'Vendedora',
      'Período: 01/2018 a 12/2022',
      'Equipe de três pessoas',
      'Atendimento ao cliente e controle do caixa em duas lojas do centro da cidade, com metas.',
      'Também cuidei do estoque.',
    ]);
    expect(resume.work).toEqual([
      {
        position: 'Loja Exemplo (fictícia)',
        name: 'Vendedora',
        startDate: '2018-01',
        endDate: '2022-12',
        summary:
          'Equipe de três pessoas\nAtendimento ao cliente e controle do caixa em duas lojas do ' +
          'centro da cidade, com metas. Também cuidei do estoque.',
        highlights: [],
      },
    ]);
  });
});

it('does not join a job without dates to the bullet above it', () => {
  const { resume } = textToResume([
    'Experiência',
    'Desenvolvedora — Empresa X',
    '• Construí o sistema de cobrança usado por todas as lojas',
    'Estagiária — Empresa Y',
    '• Auxiliei o time',
  ]);
  expect(resume.work.map(({ name, highlights }) => [name, highlights.length])).toEqual([
    ['Empresa X', 1],
    ['Empresa Y', 1],
  ]);
});

describe('textToResume — brackets', () => {
  it('leaves no empty pair where the dates were', () => {
    const { resume } = textToResume([
      'Experience',
      'Engineer — Acme (2019 – 2021)',
      'Education',
      'B.S. in Computer Science — University of Example (2012 – 2016)',
    ]);
    expect(resume.work[0]).toMatchObject({ position: 'Engineer', name: 'Acme' });
    expect(resume.education[0]?.institution).toBe('University of Example');
  });

  it('closes the parenthesis of a language level', () => {
    const { resume } = textToResume([
      'Idiomas',
      'Inglês — avançado (TOEFL 100)',
      'Libras (básico)',
      'Alemão: B1)',
    ]);
    expect(resume.languages).toEqual([
      { language: 'Inglês', fluency: 'avançado (TOEFL 100)' },
      { language: 'Libras', fluency: 'básico' },
      { language: 'Alemão', fluency: 'B1' },
    ]);
  });
});

describe('textToResume — personal data after the skills', () => {
  const parsed = textToResume([
    'Fulana de Tal',
    'Habilidades',
    'SQL, Power BI',
    'Dados pessoais',
    'Brasileira, 35 anos',
    'Contato',
    'Rua Exemplo, 100',
  ]);

  it('keeps them out of the skills, and loses no line', () => {
    expect(parsed.resume.skills.flatMap((skill) => [skill.name, ...skill.keywords])).toEqual([
      'SQL',
      'Power BI',
    ]);
    expect(parsed.unclassified).toEqual([
      { heading: 'Dados pessoais', lines: ['Brasileira, 35 anos'] },
      { heading: 'Contato', lines: ['Rua Exemplo, 100'] },
    ]);
    const read = resumeToLines(parsed).map((line) => line.text);
    const document = JSON.stringify(buildResumeDocument(parsed, 'BR'));
    for (const line of ['Brasileira, 35 anos', 'Rua Exemplo, 100']) {
      expect(read).toContain(line);
      expect(document).toContain(line);
    }
  });
});

describe('textToResume — personal data at the top', () => {
  it('still reads the name and contact from the header', () => {
    const parsed = textToResume([
      'Contato',
      'Fulana de Tal',
      'fulana@example.com',
      'Resumo',
      'Analista de BI.',
    ]);
    expect(parsed.resume.basics.name).toBe('Fulana de Tal');
    expect(parsed.resume.basics.email).toBe('fulana@example.com');
  });
});

describe('textToResume — a sentence broken before "contato"', () => {
  it.each(['contato.', 'Contato.', 'dados pessoais.', 'informações de contato'])(
    'keeps the next bullets and jobs in work (%s)',
    (end) => {
      const parsed = textToResume([
        'Fulana de Tal',
        'Experiência',
        'Vendedora - Loja Exemplo',
        '2019 - 2021',
        '- Abri 40 contas novas, sendo o ponto de',
        end,
        '- Treinei 5 vendedores',
        'Gerente - Mercado Exemplo',
        '2021 - 2023',
        '- Cuidei do estoque',
      ]);
      expect(parsed.resume.work.map((job) => job.position)).toEqual(['Vendedora', 'Gerente']);
      expect(parsed.resume.work[0]?.highlights).toContain('Treinei 5 vendedores');
      expect(parsed.resume.work.flatMap((job) => job.highlights)).toHaveLength(3);
    },
  );
});
