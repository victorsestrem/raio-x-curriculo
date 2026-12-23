import { describe, expect, it } from 'vitest';
import { scrubOutgoingText } from './outgoing-text';

const scrub = (text: string) => scrubOutgoingText(text).text;

describe('scrubOutgoingText', () => {
  it.each([
    ['Escreva para ana@mail.com, ana＠mail.com ou ana%40mail.com', 'Escreva para ou'],
    ['Escreva para ana [at] mail.com ou ana (at) mail.com', 'Escreva para ou'],
    ['Celular +351 912 345 678 ou (11) 3333-4444', 'Celular ou'],
    ['Links: https://ana.dev, www.ana.com.br, linktr.ee/anasouza e ana.ai', 'Links: e'],
    ['CPF 123.456.789-00, RG 12.345.678-9, CEP 80000-000', 'CPF , RG , CEP'],
    ['Site:https://ana.dev, LinkedIn:linkedin.com/in/ana e a|ana.dev/cv', 'e'],
  ])('takes out what has an unmistakable shape in “%s”', (text, expected) => {
    expect(scrub(text)).toBe(expected);
  });

  it('counts what it took out, by kind', () => {
    expect(
      scrubOutgoingText('ana@mail.com, (11) 3333-4444, https://ana.dev, CPF 123.456.789-00')
        .removed,
    ).toEqual({ emails: 1, phones: 1, links: 1, documents: 1 });
  });

  it.each([
    'Migrei 12 serviços para Node.js, ASP.NET e CI/CD entre 2018-2021, com R$ 1.200.000 de economia',
    'Buscamos React/Next.js, SQL/NoSQL e Power BI/Tableau',
    'Gerente da loja da Avenida Paulista, responsável por 12 vendedores.',
    'Gestão do Instagram orgânico e do GitHub Actions',
    'Atendi lojas em Curitiba/PR e São Paulo - SP desde 12/03/2019',
  ])('leaves the rest for the person to check: “%s”', (line) => {
    expect(scrub(line)).toBe(line);
  });
});
