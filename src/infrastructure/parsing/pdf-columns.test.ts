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

  /** One column of list items that wrap, with the marker `gap` points before the text. */
  const list = (marker: (item: number) => string, gap: number, size = SIZE) =>
    Array.from({ length: 12 }, (_, item) => {
      const [y, textLeft] = [700 - item * size * 2.4, 54 + size * 0.5 + gap];
      const at = (str: string, x: number, top: number, width = str.length * size * 0.47) => ({
        ...run(str, x, top),
        transform: [size, 0, 0, size, x, top],
        width,
        height: size,
      });
      return [
        at(marker(item), 54, y, size * 0.5),
        at('Painéis que cortaram pela metade o tempo do relatório', textLeft, y, 300),
        at(`com a equipe ${'x'.repeat((item % 4) * 6)}`, textLeft, y - size * 1.2),
      ];
    });

  it.each([14, 16, 18, 24])('does not take markers %i pt before the text for a column', (gap) => {
    for (const size of [9, 10]) {
      expect(hasTwoColumns(list(() => '•', gap, size).flat())).toBe(false);
      expect(hasTwoColumns(list((item) => `${String(item + 1)}.`, gap, size).flat())).toBe(false);
      expect(hasTwoColumns(list(() => 'o', gap, size).flat())).toBe(false);
    }
  });

  it('does not take markers for a column when they are drawn after the text', () => {
    const items = list(() => '•', 18, 9);
    const markers = items.flatMap(([marker]) => marker ?? []);
    expect(hasTwoColumns([...items.flatMap(([, ...text]) => text), ...markers])).toBe(false);
  });

  it('does not take labels beside values that wrap for a column', () => {
    const rows = Array.from({ length: 8 }, (_, i) => [
      run('Ferramentas', 40, 700 - i * 24),
      run('SQL, Power BI, Excel avançado e BigQuery', 160, 700 - i * 24),
      run(`e também ${'y'.repeat(i * 2)}`, 160, 688 - i * 24),
    ]).flat();
    expect(hasTwoColumns(rows)).toBe(false);
  });

  it('still finds a narrow sidebar of short words, beside a list with markers', () => {
    const sidebar = ['SQL', 'Excel', 'AWS', 'R e SAS', 'CSS', 'Git', 'SAP'].map((skill, i) =>
      run(skill, 20, 700 - i * 14),
    );
    const main = list(() => '•', 18)
      .flat()
      .map((item) => ({
        ...item,
        transform: item.transform.map((value, i) => (i === 4 ? value + 120 : value)),
      }));
    expect(hasTwoColumns([...sidebar, ...main])).toBe(true);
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

  it('takes under a second on the busiest page it measures', () => {
    const started = performance.now();
    expect(hasTwoColumns(scattered(20_000))).toBeTypeOf('boolean');
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  it('says it did not measure a page busier than that', () => {
    expect(hasTwoColumns(scattered(20_001))).toBeUndefined();
  });
});

const scattered = (length: number) =>
  Array.from({ length }, (_, i) => run('x', (i * 37) % 600, (i * 91) % 800));
