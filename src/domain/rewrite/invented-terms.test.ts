import { describe, expect, it } from 'vitest';
import { collectFacts, findInventedTerms } from './invented-terms';

const ORIGINAL = [
  'Analista de BI · Mercado Exemplo (fictícia) · 2021-03 – present',
  'Criei painéis de vendas no Power BI para 12 lojas',
  'Reduzi a ruptura de estoque em 18% com alertas semanais em SQL',
  'Controle de estoque em planilhas',
  'Bacharelado em Administração · Universidade Exemplo · 2015 – 2019',
];
const facts = collectFacts(ORIGINAL);
const check = (sentence: string) => findInventedTerms(sentence, facts);

describe('findInventedTerms', () => {
  it('marks a number the original does not have', () => {
    expect(check('Criei painéis de vendas no Power BI que aumentaram a margem em 40%')).toEqual([
      { kind: 'number', text: '40%' },
    ]);
  });

  it('marks a tool the original does not mention', () => {
    expect(check('Criei painéis de vendas no Tableau para 12 lojas')).toEqual([
      { kind: 'name', text: 'Tableau' },
    ]);
  });

  it('marks a new company or place, written with capitals, as one name', () => {
    expect(check('Reduzi a ruptura de estoque no Banco Alfa Brasil em 18%')).toEqual([
      { kind: 'name', text: 'Banco Alfa Brasil' },
    ]);
  });

  it('marks a new title from the table and a new acronym, even opening the sentence', () => {
    // Known terms come first, then the other names in the order they are written.
    expect(check('LGPD: atuei como Gerente de Projetos nas 12 lojas')).toEqual([
      { kind: 'name', text: 'Gerente de Projetos' },
      { kind: 'name', text: 'LGPD' },
    ]);
  });

  it('marks a new year and keeps a year that is in the dates', () => {
    expect(check('Desde 2021, reduzi a ruptura em 18%; antes, em 2017, nada')).toEqual([
      { kind: 'number', text: '2017' },
    ]);
  });

  it('does not mark a synonym, a new word order or a glued spelling', () => {
    expect(check('Com SQL e alertas semanais, reduzi em 18% a ruptura de estoque')).toEqual([]);
    expect(check('Controlei o estoque no Excel')).toEqual([]);
    expect(check('Desenvolvi dashboards de vendas em PowerBI para as 12 lojas')).toEqual([]);
  });

  it('does not mark the verb opening a sentence, nor a month', () => {
    expect(check('Liderei, desde Março de 2021, a análise de vendas. Criei alertas')).toEqual([]);
  });

  it('writes each new term once', () => {
    expect(check('Tableau aqui, Tableau ali, 40% e 40%')).toEqual([
      { kind: 'name', text: 'Tableau' },
      { kind: 'number', text: '40%' },
    ]);
  });
});
