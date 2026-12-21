import { describe, expect, it } from 'vitest';
import { checkContact, checkDates, checkSections, checkTextVolume } from './content-checks';
import type { ReadDocument } from './document';

const document = (...lines: readonly string[]): ReadDocument => ({
  lines,
  layout: { kind: 'docx', tableCount: 0, columnTableCount: 0, imageCount: 0 },
});

const HEADER = ['FULANA DE TAL', 'ANALISTA DE DADOS', 'fulana@example.com | (11) 90000-0000'];
const WORK = ['Experiência', 'Analista de BI — Loja Exemplo (fictícia)', '03/2021 – atual'];

describe('checkSections', () => {
  it('is fine with titles it knows', () => {
    expect(checkSections(document(...HEADER, ...WORK, 'HABILIDADES', 'SQL'))).toMatchObject({
      status: 'ok',
      count: 2,
    });
  });

  it('reports a resume with no known section', () => {
    expect(
      checkSections(document(...HEADER, 'MINHA JORNADA', 'Trabalhei em lojas e escritórios')),
    ).toMatchObject({ status: 'problem', code: 'no-sections', quotes: ['MINHA JORNADA'] });
  });

  it('warns when neither experience nor education is there', () => {
    expect(checkSections(document(...HEADER, 'Habilidades', 'SQL, Excel'))).toMatchObject({
      status: 'warning',
      code: 'no-core-section',
    });
  });

  it('warns about titles it does not know, quoting them', () => {
    expect(
      checkSections(document(...HEADER, ...WORK, 'O QUE EU DOMINO', 'Consultas em SQL')),
    ).toMatchObject({ status: 'warning', code: 'unknown-headings', quotes: ['O QUE EU DOMINO'] });
  });

  it('does not take companies, job titles or lists in capitals for section titles', () => {
    const lines = [
      ...HEADER,
      'EXPERIÊNCIA',
      'LOJA EXEMPLO',
      'Analista de BI',
      '03/2021 – atual',
      'GERENTE DE VENDAS',
      '2019 – 2020',
      'HABILIDADES',
      'PHOTOSHOP',
      'ILLUSTRATOR',
      'INDESIGN',
      'Outras ferramentas',
    ];
    expect(checkSections(document(...lines)).status).toBe('ok');
  });
});

describe('checkDates', () => {
  const work = (...dates: readonly string[]) =>
    document(
      'Experiência',
      ...dates.flatMap((date) => ['Analista — Loja Exemplo (fictícia)', date]),
    );

  it('is fine when every date is written the same way', () => {
    expect(checkDates(work('03/2021 – atual', '02/2018 a 02/2021'))).toMatchObject({
      status: 'ok',
      count: 2,
    });
  });

  it('accepts a course with years only beside jobs with month and year', () => {
    const { lines } = work('mar/2021 – atual');
    expect(checkDates(document(...lines, 'Formação', 'Estatística', '2014 – 2017')).status).toBe(
      'ok',
    );
  });

  it('reports jobs without any date', () => {
    expect(
      checkDates(document('Experiência', 'Analista — Loja Exemplo (fictícia)', '• Meta de 2023')),
    ).toMatchObject({ status: 'problem', code: 'no-dates' });
  });

  it('warns about mixed ways of writing, quoting one of each', () => {
    expect(checkDates(work('mar/2021 – atual', '02/2018 a 02/2021'))).toMatchObject({
      status: 'warning',
      code: 'mixed-dates',
      quotes: ['mar/2021 – atual', '02/2018 a 02/2021'],
    });
  });

  it('warns about years with two digits', () => {
    expect(checkDates(work('03/21 a 08/24'))).toMatchObject({
      status: 'warning',
      code: 'short-year',
      quotes: ['03/21'],
    });
  });

  it('warns about a job with years only', () => {
    expect(checkDates(work('2019 – 2021'))).toMatchObject({
      status: 'warning',
      code: 'year-only',
      count: 1,
    });
  });

  it('does not apply without a section that has dates', () => {
    expect(checkDates(document('Habilidades', 'SQL')).status).toBe('not-applicable');
  });
});

describe('checkContact', () => {
  const body = 'Analista de dados com experiência em varejo e logística';

  it('finds an e-mail and a phone number anywhere in the text', () => {
    expect(
      checkContact(document('Fulana de Tal', body, 'fulana@example.com', '(11) 90000-0000')),
    ).toMatchObject({ status: 'ok', quotes: ['fulana@example.com', '(11) 90000-0000'] });
  });

  it('reports a resume with neither', () => {
    expect(checkContact(document('Fulana de Tal', body, '03/2021 – 08/2024'))).toMatchObject({
      status: 'problem',
      code: 'no-contact',
    });
  });

  it('warns when one of them is missing', () => {
    expect(checkContact(document(body, 'fulana@example.com')).code).toBe('no-phone');
    expect(checkContact(document(body, '(11) 90000-0000')).code).toBe('no-email');
  });

  it('does not take the digits of an e-mail for a phone number', () => {
    expect(checkContact(document(body, 'fulana.11900000000@example.com')).code).toBe('no-phone');
  });
});

describe('checkTextVolume', () => {
  const words = (count: number) => document(...Array.from({ length: count }, () => 'palavra'));

  it('is fine with the usual amount of text', () => {
    expect(checkTextVolume(words(400))).toMatchObject({ status: 'ok', count: 400 });
  });

  it('warns about very little and about too much', () => {
    expect(checkTextVolume(words(20))).toMatchObject({ status: 'warning', code: 'little-text' });
    expect(checkTextVolume(words(1_500))).toMatchObject({ status: 'warning', code: 'much-text' });
  });

  it('does not count bullets and dashes as words', () => {
    expect(checkTextVolume(document('• Relatórios — painéis', ...words(60).lines)).count).toBe(62);
  });
});
