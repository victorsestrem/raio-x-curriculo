import { describe, expect, it } from 'vitest';
import { collectFacts, findInventedTerms } from './invented-terms';
import { resumeSchema, type ParsedResume } from '../resume/resume';
import {
  applyRewrite,
  bulletPlaces,
  buildRewriteSource,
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
  const source = buildRewriteSource(parsed);

  it('sends no contact or personal data, from any field of the resume', () => {
    const sent = JSON.stringify(source);
    for (const piece of CONTACT) expect(sent).not.toContain(piece);
  });

  it('sends only the allowed fields: summary, jobs, bullets, courses and skills', () => {
    expect(source).toEqual({
      summary: { id: 'summary', text: 'de , analista de BI. ou .' },
      experiences: [
        {
          title: 'Analista de BI · Mercado Exemplo (fictícia) · 2021-03 – present',
          bullets: [
            { id: 'w0.0', text: 'Criei painéis de vendas no Power BI para 12 lojas' },
            { id: 'w0.1', text: 'Portfólio em' },
          ],
        },
      ],
      education: ['Bacharelado em Administração · Universidade Exemplo'],
      skills: ['Ferramentas: SQL, Power BI'],
    });
  });

  it('writes a skill with no keywords without a colon', () => {
    const lone = buildRewriteSource({
      ...parsed,
      resume: { ...parsed.resume, skills: [{ name: 'Negociação', keywords: [] }] },
    });
    expect(lone.skills).toEqual(['Negociação']);
  });

  it('lists every rewritable sentence, and the facts of the whole resume', () => {
    expect([...itemsById(source).keys()]).toEqual(['summary', 'w0.0', 'w0.1']);
    expect([...originalSentences(parsed).keys()]).toEqual(['summary', 'w0.0', 'w0.1']);
    expect(originalSentences(parsed).get('w0.1')).toBe('Portfólio em github.com/fulana-example');
    expect(resumeFacts(parsed)).toContain('Portfólio em github.com/fulana-example');
  });

  it('finds the name in the header and the e-mail when the reader did not', () => {
    const nameless: ParsedResume = {
      resume: resumeSchema.parse({
        basics: { email: 'ana.souza@example.com', summary: 'Ana Souza é Analista de BI. SOUZA' },
        work: [{ position: 'Analista', name: 'Mercado Exemplo', highlights: ['Painéis da Ana'] }],
      }),
      unclassified: [{ lines: ['', 'Ana Souza - Analista de BI'] }],
    };
    const source = buildRewriteSource(nameless);
    expect(source.summary.text).toBe('é Analista de BI.');
    expect(source.experiences[0]?.bullets[0]?.text).toBe('Painéis da');
    expect(source.experiences[0]?.title).toContain('Analista');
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
