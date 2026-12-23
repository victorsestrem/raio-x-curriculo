import { describe, expect, it } from 'vitest';
import { textToResume } from '../resume/text-to-resume';
import { collectFacts, findInventedTerms } from './invented-terms';
import { resumeSchema, type ParsedResume } from '../resume/resume';
import {
  applyRewrite,
  bulletPlaces,
  buildRewriteSource,
  editRewriteSource,
  suggestedName,
  itemsById,
  originalSentences,
  resumeFacts,
} from './rewrite-source';

/** A made-up resume with every kind of contact and personal data, in every place it can be. */
const parsed: ParsedResume = {
  resume: resumeSchema.parse({
    basics: {
      name: 'Fulana Maria de Tal',
      label: 'Analista de Dados | fulana@example.com',
      email: 'fulana@example.com',
      phone: '(11) 90000-0000',
      url: 'https://fulana.dev',
      summary: 'Fulana de Tal, analista de BI. Contato: (11) 98888-7777 ou fulana.tal@example.com.',
      location: { city: 'Porto Alegre', region: 'RS' },
      profiles: [{ network: 'LinkedIn', url: 'https://linkedin.com/in/fulana-example' }],
    },
    work: [
      {
        position: 'Analista de BI',
        name: 'Mercado Exemplo (fictícia)',
        location: 'Porto Alegre, RS',
        startDate: '2021-03',
        highlights: [
          'Criei painéis de vendas no Power BI para 12 lojas',
          'Portfólio em github.com/fulana-example',
        ],
      },
    ],
    education: [{ degree: 'Bacharelado em Administração', institution: 'Universidade Exemplo' }],
    skills: [{ name: 'Ferramentas', keywords: ['SQL', 'Power BI'] }],
  }),
  unclassified: [
    {
      heading: 'Dados pessoais',
      lines: ['CPF: 123.456.789-09 · RG 12.345.678-9', 'Brasileira, solteira, 35 anos'],
    },
  ],
};

const CONTACT = [
  'Fulana',
  'Maria',
  'Tal',
  'example.com',
  'fulana.dev',
  '90000',
  '98888',
  'linkedin',
  'github',
  'Porto Alegre',
  '123.456',
  '12.345',
  'solteira',
  '35 anos',
];

describe('buildRewriteSource', () => {
  const { source, removed } = buildRewriteSource(parsed, 'Fulana Maria de Tal');

  it('sends no contact or personal data, from any field of the resume', () => {
    const sent = JSON.stringify(source);
    for (const piece of CONTACT) expect(sent).not.toContain(piece);
  });

  it('sends only the allowed fields: summary, jobs, bullets, courses and skills', () => {
    expect(source).toEqual({
      summary: { id: 'summary', text: 'de , analista de BI. Contato: ou' },
      experiences: [
        {
          title: {
            id: 'w0',
            text: 'Analista de BI · Mercado Exemplo (fictícia) · 2021-03 – atual',
          },
          bullets: [
            { id: 'w0.0', text: 'Criei painéis de vendas no Power BI para 12 lojas' },
            { id: 'w0.1', text: 'Portfólio em' },
          ],
        },
      ],
      education: [{ id: 'e0', text: 'Bacharelado em Administração · Universidade Exemplo' }],
      skills: [{ id: 's0', text: 'Ferramentas: SQL, Power BI' }],
    });
    expect(removed).toEqual({
      names: ['Fulana', 'Tal'],
      emails: 1,
      phones: 1,
      links: 1,
      documents: 0,
    });
  });

  it('writes a course with only its end year as that year', () => {
    const course = buildRewriteSource(
      {
        ...parsed,
        resume: {
          ...parsed.resume,
          education: [{ institution: 'Universidade Exemplo', endDate: '2018' }],
        },
      },
      '',
    );
    expect(course.source.education).toEqual([{ id: 'e0', text: 'Universidade Exemplo · 2018' }]);
  });

  it('writes a skill with no keywords without a colon', () => {
    const lone = buildRewriteSource(
      { ...parsed, resume: { ...parsed.resume, skills: [{ name: 'Negociação', keywords: [] }] } },
      '',
    );
    expect(lone.source.skills).toEqual([{ id: 's0', text: 'Negociação' }]);
  });

  it('applies the person’s edits, leaving an emptied bullet out', () => {
    const edited = editRewriteSource(
      source,
      new Map([
        ['summary', 'Analista de BI.'],
        ['w0.1', '  '],
        ['s0', 'SQL e Power BI'],
      ]),
    );
    expect(edited.summary.text).toBe('Analista de BI.');
    expect(edited.experiences[0]?.bullets.map((bullet) => bullet.id)).toEqual(['w0.0']);
    expect(edited.skills).toEqual([{ id: 's0', text: 'SQL e Power BI' }]);
    expect([...itemsById(edited).keys()]).toEqual(['summary', 'w0.0']);
  });

  it('lists every rewritable sentence, and the facts of the whole resume', () => {
    expect([...itemsById(source).keys()]).toEqual(['summary', 'w0.0', 'w0.1']);
    expect([...originalSentences(parsed).keys()]).toEqual(['summary', 'w0.0', 'w0.1']);
    expect(originalSentences(parsed).get('w0.1')).toBe('Portfólio em github.com/fulana-example');
    expect(resumeFacts(parsed)).toContain('Portfólio em github.com/fulana-example');
  });

  it('counts the dates of jobs, courses, projects and certificates as facts', () => {
    const dated: ParsedResume = {
      resume: resumeSchema.parse({
        work: [{ position: 'Analista de BI', name: 'Mercado Exemplo', startDate: '2019-03' }],
        education: [{ institution: 'Universidade Exemplo', endDate: '2017' }],
        projects: [{ name: 'Painel aberto', startDate: '2018', endDate: '2018-06' }],
        certificates: [{ name: 'Certificado Exemplo', date: '2020-05-10' }],
      }),
      unclassified: [],
    };
    const facts = collectFacts(resumeFacts(dated));
    for (const sentence of [
      'Lidero painéis desde 2019',
      'Formada em 2017',
      'Certificada em 2020',
    ]) {
      expect(findInventedTerms(sentence, facts)).toEqual([]);
    }
    expect(findInventedTerms('Lidero painéis desde 2015', facts)).toHaveLength(1);
  });

  it('names the job above a bullet with the dates in the format’s own way', () => {
    expect(bulletPlaces(parsed, 'BR').get('w0.1')).toBe(
      'Analista de BI · Mercado Exemplo (fictícia) · 03/2021 – atual',
    );
    expect(bulletPlaces(parsed, 'US').get('w0.1')).toBe(
      'Analista de BI · Mercado Exemplo (fictícia) · Mar 2021 – Present',
    );
  });
});

describe('applyRewrite', () => {
  it('puts the accepted sentences in place and keeps everything else', () => {
    const edited = applyRewrite(
      parsed,
      new Map([
        ['summary', 'Analista de BI com painéis de vendas.'],
        ['w0.0', 'Criei painéis de vendas no Power BI, usados por 12 lojas'],
      ]),
    );
    expect(edited.resume.basics.summary).toBe('Analista de BI com painéis de vendas.');
    expect(edited.resume.basics.email).toBe('fulana@example.com');
    expect(edited.resume.work[0]?.highlights).toEqual([
      'Criei painéis de vendas no Power BI, usados por 12 lojas',
      'Portfólio em github.com/fulana-example',
    ]);
    expect(edited.unclassified).toBe(parsed.unclassified);
  });

  it('returns the same resume when nothing was accepted', () => {
    expect(applyRewrite(parsed, new Map())).toBe(parsed);
  });
});

/** What the real reader makes of a resume with this header and a made-up body. */
function readWithHeader(header: readonly string[]): ParsedResume {
  return textToResume([
    ...header,
    'dados.analista@example.com',
    '',
    'Resumo',
    'Ana Souza é Analista de Dados com foco em BI e Dados.',
    '',
    'Experiência',
    'Analista de Dados - Mercado Exemplo',
    '03/2021 - atual',
    '- Painéis de Dados para a equipe da Ana Souza',
  ]);
}

describe('the name field', () => {
  it.each([
    [['Ana Souza | 28 anos', 'Analista de Dados']],
    [['Nome: Ana Souza', 'Analista de Dados']],
    [['Currículo', 'Dados Pessoais', 'Nome: Ana Souza']],
    [['Ana Souza - Analista de BI', 'Porto Alegre']],
    [['Curriculum Vitae', 'Ana Souza', 'Analista de Dados']],
  ])('cuts only the name and keeps the body’s words (%j)', (header) => {
    const { source, removed } = buildRewriteSource(readWithHeader(header), 'Ana Souza');
    const sent = JSON.stringify(source);
    expect(sent).not.toMatch(/(?<!\p{L})(?:Ana|Souza)(?!\p{L})/u);
    expect(sent).toContain('Analista de Dados com foco em BI e Dados');
    expect(sent).toContain('Painéis de Dados para a equipe da');
    expect(removed.names).toEqual(['Ana', 'Souza']);
  });

  it('cuts nothing as a name when the field is empty', () => {
    const { source } = buildRewriteSource(readWithHeader(['Ana Souza - Analista de BI']), '');
    expect(source.summary.text).toContain('Ana Souza é Analista de Dados');
  });

  it.each(['ana souza', 'ANA SOUZA', 'ana de souza'])(
    'cuts the name however it is typed (%s)',
    (typed) => {
      const { source } = buildRewriteSource(readWithHeader(['Ana Souza - Analista de BI']), typed);
      expect(JSON.stringify(source)).not.toMatch(/(?<!\p{L})(?:Ana|Souza)(?!\p{L})/u);
    },
  );

  it('cuts an accented, hyphenated name typed plainly, and a lowercase one in a row', () => {
    const parsed = textToResume([
      'Currículo Vitae',
      'Resumo',
      "José Souza-Lima D'Ávila, jose souza no BI",
    ]);
    const text = buildRewriteSource(parsed, "jose souza-lima d'avila").source.summary.text;
    expect(text).not.toMatch(/jos[eé]|souza|lima|ávila/iu);
    expect(text).toContain('no BI');
  });

  it.each([
    [['Ana Souza | 28 anos', 'Analista de Dados'], 'Ana Souza'],
    [['Dados Pessoais', 'Ana Souza'], ''],
    [['Curriculum Vitae', 'Ana Souza', 'Analista de Dados'], ''],
    [['Curitiba, PR', 'Analista de Dados'], ''],
    [['Ruby Costa | Analista de Dados'], 'Ruby Costa'],
  ])('leaves the field empty when the guess is no name (%j)', (header, expected) => {
    expect(suggestedName(readWithHeader(header))).toBe(expected);
  });

  it('starts with the name the reader found, or a guess from the header', () => {
    expect(suggestedName(textToResume(['Ana Souza', 'Resumo', 'Analista de BI']))).toBe(
      'Ana Souza',
    );
    expect(suggestedName(readWithHeader(['Ana Souza - Analista de BI']))).toBe('Ana Souza');
    expect(suggestedName(readWithHeader(['Currículo Vitae – Ana Souza']))).toBe('Ana Souza');
  });
});
