import { describe, expect, it } from 'vitest';
import { runsToLines, type PdfTextRun } from './pdf-lines';

const run = (str: string, x: number, y: number, width: number, hasEOL = false): PdfTextRun => ({
  str,
  hasEOL,
  transform: [10, 0, 0, 10, x, y],
  width,
  height: 10,
});

describe('runsToLines', () => {
  it('breaks lines on hasEOL and drops empty ones', () => {
    expect(
      runsToLines([
        run('Fulana de Tal', 0, 700, 60, true),
        run('', 0, 690, 0, true),
        run('Analista', 0, 680, 40, true),
      ]),
    ).toEqual(['Fulana de Tal', 'Analista']);
  });

  it('adds the space pdf.js left out between two runs on the same line', () => {
    expect(runsToLines([run('Analista', 0, 700, 40), run('de BI', 45, 700, 25, true)])).toEqual([
      'Analista de BI',
    ]);
  });

  it('does not add a space between pieces of the same word', () => {
    expect(runsToLines([run('Experi', 0, 700, 30), run('ência', 30.5, 700, 25, true)])).toEqual([
      'Experiência',
    ]);
  });

  it('starts a new line when the text moves down without hasEOL', () => {
    expect(runsToLines([run('Formação', 0, 700, 40), run('Estatística', 0, 680, 50)])).toEqual([
      'Formação',
      'Estatística',
    ]);
  });

  it('keeps content order, so the columns of a two-column page stay apart', () => {
    const left = [run('Experiência', 0, 700, 50, true), run('Analista de BI', 0, 688, 60, true)];
    const right = [run('Habilidades', 300, 700, 50, true), run('SQL', 300, 688, 20, true)];
    expect(runsToLines([...left, ...right])).toEqual([
      'Experiência',
      'Analista de BI',
      'Habilidades',
      'SQL',
    ]);
  });

  it('works with runs that carry no position', () => {
    expect(runsToLines([{ str: 'Beltrano da ' }, { str: 'Silva', hasEOL: true }])).toEqual([
      'Beltrano da Silva',
    ]);
  });

  it('does not double a space that is already at the end of a run', () => {
    expect(runsToLines([run('Analista ', 0, 700, 40), run('de BI', 60, 700, 25)])).toEqual([
      'Analista de BI',
    ]);
  });

  it('joins 300 thousand runs on one line in under a second', () => {
    const many = Array.from({ length: 300_000 }, (_, index) => run('a', index * 10, 700, 5));
    const started = performance.now();
    const [line] = runsToLines(many);
    expect(performance.now() - started).toBeLessThan(1_000);
    expect(line).toHaveLength(599_999);
  });
});
