import { describe, expect, it } from 'vitest';
import { checkReadability } from './check-readability';
import type { ReadDocument } from './document';

const pdf = (lines: readonly string[]): ReadDocument => ({
  lines,
  layout: { kind: 'pdf', pages: [{ characters: 1_000, twoColumns: false, hasImage: false }] },
});

describe('checkReadability', () => {
  it('gives one finding per check, the same ones every time', () => {
    const document = pdf(['Fulana de Tal', 'Experiência', 'Analista de BI', '03/2021 – atual']);
    const findings = checkReadability(document);
    expect(new Set(findings.map((finding) => finding.check)).size).toBe(8);
    expect(findings).toHaveLength(8);
    expect(checkReadability(document)).toEqual(findings);
  });

  it.each([
    ['ordinary text', 'Analista de dados em 03/2021, relatórios e painéis de vendas '],
    ['digits', '1234567 '],
    ['capitals', 'EXPERIÊNCIAS E JORNADA '],
    ['one unbroken word', 'a.b-c_d'],
    ['broken e-mails', 'fulana@@example '],
  ])('reads 200 thousand characters of %s in under a second', (_, piece) => {
    const text = piece.repeat(Math.ceil(200_000 / piece.length)).slice(0, 200_000);
    const lines = ['Experiência'];
    for (let start = 0; start < text.length; start += 1_000) {
      lines.push(text.slice(start, start + 1_000));
    }
    const started = performance.now();
    checkReadability(pdf(lines));
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  it('reads 200 thousand characters in very short lines in under a second', () => {
    const lines = ['Experiência', ...Array.from({ length: 40_000 }, () => 'TEXTO')];
    const started = performance.now();
    checkReadability(pdf(lines));
    expect(performance.now() - started).toBeLessThan(1_000);
  });
});
