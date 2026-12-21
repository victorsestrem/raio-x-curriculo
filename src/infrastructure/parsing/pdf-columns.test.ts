import { describe, expect, it } from 'vitest';
import { hasTwoColumns } from './pdf-columns';
import type { PdfTextRun } from './pdf-lines';

const SIZE = 10;
const run = (str: string, x: number, y: number): PdfTextRun => ({
  str,
  transform: [SIZE, 0, 0, SIZE, x, y],
  width: str.length * 5,
  height: SIZE,
});
/** A block of lines of different lengths, one under the other. */
const block = (x: number, top: number, count: number, step = 14) =>
  Array.from({ length: count }, (_, i) =>
    run(`linha ${'x'.repeat(5 + (i % 4) * 6)}`, x, top - i * step),
  );

describe('hasTwoColumns', () => {
  it('finds a column beside another, under a full-width title', () => {
    const title = run(
      'Fulana de Tal, Analista de Dados em Curitiba e região metropolitana',
      40,
      760,
    );
    expect(hasTwoColumns([title, ...block(40, 700, 12), ...block(340, 700, 9)])).toBe(true);
  });

  it('finds a narrow sidebar on the left', () => {
    expect(hasTwoColumns([...block(40, 700, 8), ...block(220, 705, 30)])).toBe(true);
  });

  it('does not take dates at the right margin for a column', () => {
    const jobs = Array.from({ length: 8 }, (_, i) => [
      run('Analista de Dados', 40, 700 - i * 14),
      run('mar/2021 – atual'.slice(i % 3), 460 + (i % 3) * 5, 700 - i * 14),
    ]).flat();
    expect(hasTwoColumns(jobs)).toBe(false);
  });

  it('does not take equal dates drawn after all the titles for a column', () => {
    const titles = block(40, 700, 8);
    const dates = Array.from({ length: 8 }, (_, i) => run('2014 – 2017', 480, 700 - i * 14));
    expect(hasTwoColumns([...titles, ...dates])).toBe(false);
  });

  it('does not take a list of labels and values for columns', () => {
    const rows = Array.from({ length: 8 }, (_, i) => [
      run('Rótulo', 40, 700 - i * 14),
      run(`valor ${'y'.repeat(i * 3)}`, 160, 700 - i * 14),
    ]).flat();
    expect(hasTwoColumns(rows)).toBe(false);
  });

  it('does not take indented bullets for a column', () => {
    const lines = Array.from({ length: 20 }, (_, i) =>
      run('texto de uma linha comprida do currículo', i % 4 === 0 ? 40 : 60, 700 - i * 14),
    );
    expect(hasTwoColumns(lines)).toBe(false);
  });

  it('does not report a short note on the side', () => {
    expect(hasTwoColumns([...block(40, 700, 20), ...block(400, 700, 3)])).toBe(false);
  });

  it('copes with runs that have no position, blank runs and text on its side', () => {
    expect(hasTwoColumns([])).toBe(false);
    expect(hasTwoColumns([{ str: 'Fulana' }, run(' ', 0, 0)])).toBe(false);
    const sideways = block(340, 700, 9).map((r) => ({
      ...r,
      transform: [0, 10, -10, 0, 340, 700],
    }));
    expect(hasTwoColumns([...block(40, 700, 12), ...sideways])).toBe(false);
  });

  it.each([20_000, 200_000])('takes under a second on a page with %i runs', (length) => {
    const many = Array.from({ length }, (_, i) => run('x', (i * 37) % 600, (i * 91) % 800));
    const started = performance.now();
    hasTwoColumns(many);
    expect(performance.now() - started).toBeLessThan(1_000);
  });
});
