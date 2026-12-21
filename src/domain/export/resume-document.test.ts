import { describe, expect, it } from 'vitest';
import type { ParsedResume } from '../resume/resume';
import { resumeSchema } from '../resume/resume';
import { textToResume } from '../resume/text-to-resume';
import {
  buildResumeDocument,
  cleanText,
  keepsWithNext,
  type DocumentBlock,
} from './resume-document';

const source = `
Fulana de Tal
Analista de Dados
Curitiba, PR | (11) 90000-0000 | fulana.de.tal@example.com
linkedin.com/in/fulana-de-tal-example | example.com/fulana

Resumo
Analista de dados com 6 anos em varejo.

Experiência
Analista de Dados Pleno — Mercado Exemplo (fictícia)
mar/2021 – atual
Área de preços e estoque.
• Painéis de vendas no Power BI
• Redução de 18% na ruptura de estoque

Formação
Técnico em Informática — Escola Exemplo (fictícia) | 2012 – 2013
Bacharelado em Estatística — Universidade Exemplo (fictícia) | 2014 – 2017
• Monografia sobre séries temporais

Habilidades
SQL, Power BI
Ferramentas: BigQuery, Looker Studio
Python

Idiomas
Inglês — avançado
Libras

Cursos
Curso Exemplo de SQL — Escola Exemplo (fictícia), 05/2023

Projetos
Painel aberto — preços de combustível | 01/2022 – 03/2022
• Dados públicos

Interesses
Corrida e xadrez
`.split('\n');

const parsed = textToResume(source);
const blocksOf = (resume: ParsedResume, format: 'BR' | 'US') =>
  buildResumeDocument(resume, format).document.blocks;
const textsOf = (blocks: readonly DocumentBlock[], kind: DocumentBlock['kind']) =>
  blocks.filter((block) => block.kind === kind).map(({ text }) => text);
/** The document as a reader would hand it back. */
const toLines = (blocks: readonly DocumentBlock[]) =>
  blocks.map(({ kind, text }) => (kind === 'bullet' ? `• ${text}` : text));
const empty: ParsedResume = { resume: resumeSchema.parse({}), unclassified: [] };

describe('buildResumeDocument', () => {
  it('writes the Brazilian format with titles in Portuguese and numeric dates', () => {
    const { document } = buildResumeDocument(parsed, 'BR');
    expect(document.language).toBe('pt-BR');
    expect(document.title).toBe('Fulana de Tal');
    expect(textsOf(document.blocks, 'section')).toEqual([
      'Resumo Profissional',
      'Experiência Profissional',
      'Formação Acadêmica',
      'Habilidades',
      'Idiomas',
      'Cursos e Certificações',
      'Projetos',
      'Interesses',
    ]);
    expect(textsOf(document.blocks, 'dates')).toEqual([
      '03/2021 – atual',
      '2012 – 2013',
      '2014 – 2017',
      '01/2022 – 03/2022',
    ]);
  });

  it('writes the American format with titles in English and leaves the content as it is', () => {
    const blocks = blocksOf(parsed, 'US');
    expect(textsOf(blocks, 'section')).toEqual([
      'Summary',
      'Experience',
      'Education',
      'Skills',
      'Languages',
      'Certifications',
      'Projects',
      'Interests',
    ]);
    expect(textsOf(blocks, 'dates')).toEqual([
      'Mar 2021 – Present',
      '2012 – 2013',
      '2014 – 2017',
      'Jan 2022 – Mar 2022',
    ]);
    expect(textsOf(blocks, 'bullet')).toEqual(textsOf(blocksOf(parsed, 'BR'), 'bullet'));
    expect(textsOf(blocks, 'entry')).toContain(
      'Bacharelado em Estatística — Universidade Exemplo (fictícia)',
    );
  });

  it('puts the contact in the body, below the name', () => {
    expect(blocksOf(parsed, 'BR').slice(0, 4)).toEqual([
      { kind: 'name', text: 'Fulana de Tal' },
      { kind: 'headline', text: 'Analista de Dados' },
      { kind: 'contact', text: 'Curitiba, PR | (11) 90000-0000 | fulana.de.tal@example.com' },
      { kind: 'contact', text: 'linkedin.com/in/fulana-de-tal-example | example.com/fulana' },
    ]);
  });

  it.each(['BR', 'US'] as const)('reads back as the same resume (%s)', (format) => {
    const again = textToResume(toLines(blocksOf(parsed, format)), { wholeParagraphs: true });
    expect(again.resume).toEqual(parsed.resume);
    expect(again.unclassified.map(({ lines }) => lines)).toEqual([['Corrida e xadrez']]);
  });

  it('puts text without a place back in its section, or in a last one of its own', () => {
    const blocks = blocksOf(
      {
        ...parsed,
        unclassified: [
          { lines: ['Disponível para viagens'] },
          { heading: 'Habilidades', lines: ['Liderança de equipes em projetos longos'] },
          { heading: 'Patentes', lines: ['• Patente Exemplo'] },
        ],
      },
      'US',
    );
    const lines = toLines(blocks);
    expect(lines.slice(lines.indexOf('Skills'), lines.indexOf('Languages'))).toContain(
      'Liderança de equipes em projetos longos',
    );
    expect(lines.slice(-4)).toEqual([
      'Patentes',
      '• Patente Exemplo',
      'Additional Information',
      'Disponível para viagens',
    ]);
  });

  it('writes one last section, even when the resume already has one with that title', () => {
    const blocks = blocksOf(
      textToResume([
        'Fulana de Tal',
        'Analista',
        'Disponível para viagens',
        'Informações adicionais',
        'CNH categoria B',
      ]),
      'BR',
    );
    expect(toLines(blocks).slice(2)).toEqual([
      'Informações Adicionais',
      'Disponível para viagens',
      'CNH categoria B',
    ]);
  });

  it('writes nothing for what is not there', () => {
    expect(blocksOf(empty, 'BR')).toEqual([]);
    const partial = { ...empty, resume: resumeSchema.parse({ basics: { name: 'Jane Doe' } }) };
    expect(blocksOf(partial, 'US')).toEqual([{ kind: 'name', text: 'Jane Doe' }]);
    const undated = resumeSchema.parse({
      work: [{ position: 'Engineer', endDate: '2020-02' }, { name: 'Example Corp' }],
      education: [{ studyType: 'MBA', area: 'Finance' }],
    });
    expect(toLines(blocksOf({ ...empty, resume: undated }, 'US'))).toEqual([
      'Experience',
      'Engineer',
      'Feb 2020',
      'Example Corp',
      'Education',
      'MBA, Finance',
    ]);
  });
});

describe('keepsWithNext', () => {
  const kinds = (...list: DocumentBlock['kind'][]) => list.map((kind) => ({ kind, text: 'x' }));

  it('keeps a title with its dates and its first line, and nothing more', () => {
    const blocks = kinds('section', 'entry', 'dates', 'bullet', 'bullet');
    expect(blocks.map((_, index) => keepsWithNext(blocks, index))).toEqual([
      true,
      true,
      true,
      false,
      false,
    ]);
  });

  it('does not chain courses that have only a title and dates', () => {
    const blocks = kinds('entry', 'dates', 'entry', 'entry', 'section');
    expect(blocks.map((_, index) => keepsWithNext(blocks, index))).toEqual([
      true,
      false,
      false,
      false,
      true,
    ]);
  });
});

describe('cleanText', () => {
  it('joins accents, drops control characters and icons, and keeps the rest', () => {
    expect(cleanText('Cafe\u0301 \u0000\u001b e\u00ad quipe\t\uf0e0  <b>&amp;</b> 🙂')).toBe(
      'Café e quipe <b>&amp;</b> 🙂',
    );
    expect(cleanText('a\ud800b')).toBe('a b');
    expect(cleanText('\ufb01ltro, o\ufb03ce')).toBe('filtro, office');
  });
});

it('shows a link the way people write it, even when it cannot be decoded', () => {
  const url = (value: string) =>
    blocksOf({ ...empty, resume: resumeSchema.parse({ basics: { url: value } }) }, 'BR')[0]?.text;
  expect(url('https://example.com/jo%C3%A3o/')).toBe('example.com/joão');
  expect(url('https://example.com/%E3')).toBe('example.com/%E3');
});
