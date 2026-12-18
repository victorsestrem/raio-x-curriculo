import { describe, expect, it } from 'vitest';
import { findDateRange, parseDate } from './dates';

describe('parseDate', () => {
  it.each([
    ['mar/2021', '2021-03'],
    ['03/2021', '2021-03'],
    ['3/2021', '2021-03'],
    ['março de 2019', '2019-03'],
    ['Mar 2021', '2021-03'],
    ['Sept. 2020', '2020-09'],
    ['December 2018', '2018-12'],
    ['dez/2018', '2018-12'],
    ['2020', '2020'],
  ])('reads %j as %s', (input, expected) => {
    expect(parseDate(input)).toBe(expected);
  });

  it.each([['foo 2021'], ['13/2021'], ['21'], ['']])('rejects %j', (input) => {
    expect(parseDate(input)).toBeUndefined();
  });
});

describe('findDateRange', () => {
  it.each([
    ['mar/2021 – atual', { startDate: '2021-03', current: true }],
    ['03/2021 a 08/2024', { startDate: '2021-03', endDate: '2024-08', current: false }],
    ['2021–atual', { startDate: '2021', current: true }],
    ['Mar 2021 – Present', { startDate: '2021-03', current: true }],
    ['Jan 2018 - Dec 2020', { startDate: '2018-01', endDate: '2020-12', current: false }],
    ['de março de 2019 até 2020', { startDate: '2019-03', endDate: '2020', current: false }],
    ['ago/2022 até o momento', { startDate: '2022-08', current: true }],
    ['June 2015 to May 2017', { startDate: '2015-06', endDate: '2017-05', current: false }],
  ])('reads the range in %j', (line, expected) => {
    expect(findDateRange(line)?.range).toEqual(expected);
  });

  it('reads a single year as the end date', () => {
    expect(findDateRange('Estatística, 2020')?.range).toEqual({ endDate: '2020', current: false });
  });

  it('cuts the dates out and keeps the rest of the line', () => {
    expect(findDateRange('Analista de BI — Exemplo (fictícia) | mar/2021 – atual')?.rest).toBe(
      'Analista de BI — Exemplo (fictícia) |',
    );
  });

  it('keeps positions right when the line has accents', () => {
    expect(findDateRange('Gestão de Operações · março de 2020 – hoje')?.rest).toBe(
      'Gestão de Operações ·',
    );
  });

  it.each([
    ['Responsável pelos relatórios de vendas'],
    ['(51) 99999-2021'],
    ['Omar2021'],
    ['R$ 12/20'],
  ])('finds no date in %j', (line) => {
    expect(findDateRange(line)).toBeUndefined();
  });
});
