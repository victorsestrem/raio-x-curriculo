import { describe, expect, it } from 'vitest';
import type { ResumeFormat } from '../resume/resume-format';
import { textToResume } from '../resume/text-to-resume';
import { createPersonalDataFilter } from './personal-data';
import { buildResumeDocument } from './resume-document';

const strip = (text: string, format: ResumeFormat, loose = true) => {
  const filter = createPersonalDataFilter(format);
  return { text: filter.strip(text, { loose }), fields: filter.removed.map(({ field }) => field) };
};

describe('personal data in the American format', () => {
  it.each([
    ['Idade: 35 anos', '', ['age']],
    ['Data de nascimento: 01/02/1990', '', ['birthDate']],
    ['Date of birth: February 1, 1990', '', ['birthDate']],
    ['Nascida em 1 de fevereiro de 1990', '', ['birthDate']],
    ['Estado civil: solteiro(a)', '', ['maritalStatus']],
    ['CPF nº 000.000.000-00', '', ['taxId']],
    ['CPF: 00000000000', '', ['taxId']],
    ['RG: 00.000.000-0 SSP/SP', '', ['nationalId']],
    ['SSN: 000-00-0000', '', ['taxId']],
    ['Brasileira, 35 anos, casada, Curitiba', 'Brasileira, Curitiba', ['age', 'maritalStatus']],
    ['CNH B | Solteira', 'CNH B', ['maritalStatus']],
    ['Estado Civil: União estável', '', ['maritalStatus']],
    ['Born in 1990', '', ['birthDate']],
    ['Data de nascimento: 12/03/1990 | 34 anos', '', ['birthDate', 'age']],
    ['Nascido em 12/03/1990 · 34 anos', '', ['birthDate', 'age']],
    ['34 anos | Nascido em 12/03/1990', '', ['birthDate', 'age']],
    ['Nascido em 1990 | Curitiba', 'Curitiba', ['birthDate']],
    ['Data de nascimento: 05/1990', '', ['birthDate']],
    ['R.G. 00.000.000-0', '', ['nationalId']],
    ['Nome social: Fulana. Idade: 35', 'Nome social: Fulana.', ['age']],
  ])('%s → "%s"', (line, text, fields) => {
    expect(strip(line, 'US')).toEqual({ text, fields });
  });

  it.each([
    'Analista com 5 anos de experiência',
    'Gerente há 12 anos',
    'Startup nascida em 2015',
    'Startup nascida em 1999',
    'Java, 10 anos',
    'SQL, 15 anos',
    'Python, 35 anos',
    'Curitiba, 35 anos',
    'Ticket age: 5 days',
    'Age: 30 days',
    'Average age: 35',
    'Average age of 35 in the team',
    'Single sign-on for 300 users',
    'Reduzi o prazo de 10 para 2 dias (RG do cliente em 1 passo)',
  ])('leaves "%s" alone', (line) => {
    expect(strip(line, 'US')).toEqual({ text: line, fields: [] });
  });

  it('only takes words with no label where people write them about themselves', () => {
    expect(strip('Empresa familiar, 35 anos', 'US', false).fields).toEqual([]);
  });
});

it('takes only the documents out of the Brazilian format', () => {
  expect(strip('Casada, 35 anos, CPF 000.000.000-00', 'BR')).toEqual({
    text: 'Casada, 35 anos',
    fields: ['taxId'],
  });
});

it('reports what was removed from the document, as it was written', () => {
  const parsed = textToResume([
    'Fulana de Tal',
    'Analista de Dados',
    '35 anos | solteira',
    'Resumo',
    'Analista de dados. CPF: 000.000.000-00',
  ]);
  const { document, removed } = buildResumeDocument(parsed, 'US');
  expect(removed).toEqual([
    { field: 'taxId', text: 'CPF: 000.000.000-00' },
    { field: 'age', text: '35 anos' },
    { field: 'maritalStatus', text: 'solteira' },
  ]);
  expect(document.blocks.map(({ text }) => text)).toEqual([
    'Fulana de Tal',
    'Analista de Dados',
    'Summary',
    'Analista de dados.',
  ]);
});

it('stays fast on a long line', () => {
  const line = `${'nascimento 1 de '.repeat(10_000)}rg ${'1.'.repeat(20_000)}`;
  const startedAt = performance.now();
  strip(line, 'US');
  expect(performance.now() - startedAt).toBeLessThan(1_000);
});
