import { describe, expect, it } from 'vitest';
import { textToResume } from '../resume/text-to-resume';
import { collectFacts, findInventedTerms } from './invented-terms';
import { resumeSchema, type ParsedResume } from '../resume/resume';
import {
  applyRewrite,
  bulletPlaces,
  buildRewriteSource,
  guessName,
  isUsableName,
  needsConfirmedName,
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

/** What the real reader makes of a resume whose header it cannot read as a name. */
function readNameless(header: string): ParsedResume {
  return textToResume([
    header,
    'dados.analista@example.com',
    '',
    'Resumo',
    'Ana Souza é Analista de BI com foco em Dados.',
    '',
    'Experiência',
    'Analista de BI - Mercado Exemplo',
    '03/2021 - atual',
    '- Painéis de Dados para a equipe da Ana Souza',
  ]);
}

describe('the name when the reader found none', () => {
  it.each([
    ['Ana Souza - Analista de BI', 'Ana Souza'],
    ['Ana Souza | Analista de BI | Curitiba, PR', 'Ana Souza'],
    ['Currículo Vitae – Ana Souza', 'Ana Souza'],
  ])('guesses “%s” only to fill in the field', (header, guess) => {
    const parsed = readNameless(header);
    expect(needsConfirmedName(parsed)).toBe(true);
    expect(guessName(parsed)).toBe(guess);
  });

  it('cuts nothing by guessing: the job title, BI and the e-mail’s words stay', () => {
    const source = buildRewriteSource(readNameless('Ana Souza - Analista de BI'));
    expect(source.summary.text).toContain('Analista de BI com foco em Dados');
    expect(source.experiences[0]?.title).toContain('Analista de BI');
  });

  it('cuts the confirmed name and nothing else', () => {
    const source = JSON.stringify(
      buildRewriteSource(readNameless('Ana Souza | Analista de BI | Curitiba, PR'), 'Ana Souza'),
    );
    expect(source).not.toMatch(/(?<!\p{L})Ana(?!\p{L})|Souza/u);
    expect(source).toContain('Analista de BI com foco em Dados');
  });

  it.each(['ana souza', 'ANA SOUZA', 'Ana Souza'])(
    'cuts the name however it was typed (%s)',
    (typed) => {
      const source = JSON.stringify(
        buildRewriteSource(readNameless('Ana Souza - Analista'), typed),
      );
      expect(source).not.toMatch(/(?<!\p{L})Ana(?!\p{L})|Souza/u);
    },
  );

  it('cuts an accented name typed without accents', () => {
    const parsed = textToResume(['Currículo Vitae', 'Resumo', 'José Antônio, analista de BI']);
    expect(buildRewriteSource(parsed, 'jose antonio').summary.text).toBe(', analista de BI');
  });

  it('takes a title read as the name for no name', () => {
    const parsed = textToResume(['Currículo Vitae', 'Resumo', 'Analista de BI']);
    expect(needsConfirmedName(parsed)).toBe(true);
  });

  it('cuts hyphenated and apostrophe names, read or typed, and a lowercase name', () => {
    const parsed = textToResume([
      'Currículo Vitae',
      'Resumo',
      "Ana Souza-Lima D'Ávila, ana souza no BI",
    ]);
    const typed = buildRewriteSource(parsed, "ana souza-lima d'avila").summary.text;
    expect(typed).not.toMatch(/ana|souza|lima|ávila/iu);
    expect(typed).toContain('no BI');
    const read = textToResume(['Ana Souza-Lima', 'Resumo', 'Lima e Souza, analista']);
    expect(buildRewriteSource(read).summary.text).toBe('e , analista');
  });

  it('takes a name with a title word for no name, and cuts both names', () => {
    const parsed = {
      resume: resumeSchema.parse({
        basics: { name: 'Currículo de Ana Souza', summary: 'Ana Souza, Analista' },
      }),
      unclassified: [],
    };
    expect(needsConfirmedName(parsed)).toBe(true);
    expect(buildRewriteSource(parsed, 'Ana Souza').summary.text).toBe(', Analista');
  });

  it.each(['ana de souza', 'maria da silva', 'ana souza-lima'])(
    'cuts “%s” in lowercase',
    (name) => {
      const parsed = textToResume(['Currículo Vitae', 'Resumo', `Sou ${name}, analista de BI`]);
      const text = buildRewriteSource(parsed, name).summary.text;
      expect(text).not.toMatch(/(?<!\p{L})(?:ana|souza|maria|silva|lima)(?!\p{L})/u);
      expect(text).toContain('analista de BI');
    },
  );

  it('cuts the read name with its title, even when only part of it is confirmed', () => {
    const parsed = {
      resume: resumeSchema.parse({
        basics: { name: 'Currículo Ana Maria Souza', summary: 'Ana Maria Souza, Analista' },
      }),
      unclassified: [],
    };
    expect(buildRewriteSource(parsed, 'Ana').summary.text).toBe(', Analista');
  });

  it.each(['', '  ', 'de', '. ,', '--', '12', '??'])('does not take “%s” as a name', (typed) => {
    expect(isUsableName(typed)).toBe(false);
  });

  it('needs no confirmation when the reader found the name', () => {
    expect(needsConfirmedName(textToResume(['Ana Souza', 'Resumo', 'Analista de BI']))).toBe(false);
  });
});
