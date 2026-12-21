import { describe, expect, it } from 'vitest';
import { checkAtsReadability } from './check-ats-readability';

const lines = [
  'Fulana de Tal',
  'Analista de Dados',
  'fulana.de.tal@example.com',
  'Experiência',
  'Analista de BI — Distribuidora Exemplo (fictícia)',
  '03/2021 – atual',
];

describe('CheckAtsReadability', () => {
  it('puts problems before warnings and keeps what was not checked apart', () => {
    const report = checkAtsReadability({
      lines,
      layout: { kind: 'pdf', pages: [{ characters: 120, twoColumns: true, hasImage: false }] },
    });
    expect(report.toFix.map(({ check, status }) => [check, status])).toEqual([
      ['columns', 'problem'],
      ['contact', 'warning'],
      ['text-volume', 'warning'],
    ]);
    expect(report.fine.map(({ check }) => check)).toEqual(['images', 'sections', 'dates', 'pages']);
    expect(report.notChecked.map(({ check }) => check)).toEqual(['tables']);
  });

  it('explains a PDF made of images, and claims nothing about text it did not see', () => {
    const report = checkAtsReadability({
      lines: [],
      layout: { kind: 'pdf', pages: [{ characters: 0, twoColumns: false, hasImage: true }] },
    });
    expect(report.toFix.map(({ code }) => code)).toEqual(['image-only-file']);
    expect(report.fine.map(({ check }) => check)).toEqual(['pages']);
    expect(report.notChecked).toHaveLength(6);
  });
});
