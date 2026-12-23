import { describe, expect, it } from 'vitest';
import { collectFacts, findInventedTerms, findLostTerms, numberValue } from './invented-terms';

const ORIGINAL = [
  'Analista de BI · Mercado Exemplo (fictícia) · 2021-03 – present',
  'Criei painéis de vendas no Power BI para 12 lojas',
  'Reduzi a ruptura de estoque em 18% com alertas semanais em SQL',
  'Controle de estoque em planilhas',
  'Bacharelado em Administração · Universidade Exemplo · 2015 – 2019',
  'Margem de 18,5% e R$ 1.200 de economia por mês, com dez lojas e 50 mil clientes',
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
    expect(check('LGPD: atuei como Gerente de Projetos nas 12 lojas')).toEqual([
      { kind: 'name', text: 'LGPD' },
      { kind: 'name', text: 'Gerente de Projetos' },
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

  it('reads decimals with a comma or a dot, and does not glue their digits', () => {
    expect(check('Subi a margem para 18.5% com R$ 1,200 de economia')).toEqual([]);
    expect(check('Subi a margem para 185%')).toEqual([{ kind: 'number', text: '185%' }]);
    expect(check('Subi a margem para 18,6 %')).toEqual([{ kind: 'number', text: '18,6%' }]);
  });

  it('never takes a currency sign for a name', () => {
    expect(check('Economizei R$ 1.200 por mês')).toEqual([]);
    expect(check('Economizei US$ 900 por mês')).toEqual([{ kind: 'number', text: '900' }]);
  });

  it('counts numbers written out, but not the article "um"', () => {
    expect(check('Abri dez lojas para 50 mil clientes, com um painel')).toEqual([]);
    expect(check('Abri onze lojas para quatro milhões de clientes')).toEqual([
      { kind: 'number', text: 'onze' },
      { kind: 'number', text: 'quatro' },
      { kind: 'number', text: 'milhões' },
    ]);
  });

  it('marks a new name with a digit in it, whatever its case', () => {
    expect(check('Guardei os alertas no s3 da empresa')).toEqual([{ kind: 'name', text: 's3' }]);
  });
});

describe('numberValue', () => {
  it.each([
    ['18,5', '18.5'],
    ['18.50', '18.5'],
    ['1.200', '1200'],
    ['1,200', '1200'],
    ['1.200,50', '1200.5'],
    ['1,200.00', '1200'],
    ['03', '3'],
    ['185', '185'],
  ])('%s → %s', (number, value) => {
    expect(numberValue(number)).toBe(value);
  });
});

describe('findLostTerms', () => {
  it('lists the numbers and names the new sentence dropped, and nothing when it kept them', () => {
    const original = 'Atendi 1.500.000 clientes da Loja Souza com Power BI';
    expect(findLostTerms(original, 'Atendi clientes com painéis')).toEqual([
      { kind: 'number', text: '1.500.000' },
      { kind: 'name', text: 'Loja Souza' },
      { kind: 'name', text: 'Power BI' },
    ]);
    expect(findLostTerms(original, 'Com PowerBI, atendi 1.500.000 clientes da Loja Souza')).toEqual(
      [],
    );
  });
});
