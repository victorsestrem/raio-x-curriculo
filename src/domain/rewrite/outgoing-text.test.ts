import { describe, expect, it } from 'vitest';
import { scrubOutgoingText } from './outgoing-text';

const scrub = (text: string) => scrubOutgoingText(text).text;

describe('scrubOutgoingText', () => {
  it.each([
    ['Escreva para ana@mail.com, ana＠mail.com ou ana%40mail.com', 'Escreva para ou'],
    ['Escreva para ana [at] mail.com ou ana (at) mail.com', 'Escreva para ou'],
    ['Celular +351 912 345 678 ou +55 11 98888-7777', 'Celular ou'],
    ['Fone (11) 3333-4444, 11 98888 7777, 41988887777 e 3333‑4444', 'Fone , , e'],
    ['Recado 99999-4444 ou (555) 123-4567 ou 555.123.4567', 'Recado ou ou'],
    ['Links: https://ana.dev, www.ana.com.br e linktr.ee/anasouza', 'Links: e'],
    [
      'Site: ana.dev · Portfólio:ana.dev · LinkedIn:linkedin.com/in/ana · a|ana.dev/cv',
      'Site: · · ·',
    ],
    ['CPF 123.456.789-00, RG 12.345.678-9, CEP 80000-000', 'CPF , RG , CEP'],
    ['Fone (11) 90000 - 0000, (555)010-0000, 5511900000000 e 0800 000 0000', 'Fone , , e'],
    ['CEP 01.310-100 ou CEP 01310100', 'CEP ou CEP'],
    ['Fone (11) 2012-2019 ou +55 11 2095-2011', 'Fone ou'],
    ['Fone +351.912.345.678 ou +34.612.345.678', 'Fone ou'],
    ['Perfil LinkedIn:(linkedin.com/in/ana) e Site: (ana.dev)', 'Perfil e Site:'],
  ])('takes out “%s”', (text, expected) => {
    expect(scrub(text)).toBe(expected);
  });

  it('counts what it took out, by kind', () => {
    expect(
      scrubOutgoingText('ana@mail.com, (11) 3333-4444, https://ana.dev, CPF 123.456.789-00')
        .removed,
    ).toEqual({ emails: 1, phones: 1, links: 1, documents: 1 });
  });

  it.each([
    'Atendi 1.500.000 clientes e migrei 10 000 000 de linhas',
    'Promovido em 2012 2016 2019',
    'Atendi +500 clientes, +150% em vendas, +100 projetos e +10.000 usuários',
    'São +1.500.000 acessos, +1500 atendimentos, +200 unidades e 10-15 pessoas',
    'Foram +10.000.000 de acessos e +15,000,000 de linhas',
    'Analista desde 2019\n2020 – coordenadora',
    'Entre 2018-2021 e 2019–2023, com R$ 1.200.000 e 1,500,000 usuários',
    'Migrei 12 serviços para Node.js, ASP.NET e CI/CD',
    'Buscamos React/Next.js, SQL/NoSQL e Power BI/Tableau',
    'Integrei Booking.com, Three.js, Socket.io e draw.io para o Sr.João',
    'Gerente da loja da Avenida Paulista, responsável por 12 vendedores.',
    'Gestão do Instagram orgânico e do GitHub Actions',
    'Atendi lojas em Curitiba/PR e São Paulo - SP desde 12/03/2019',
  ])('keeps “%s”', (line) => {
    expect(scrub(line)).toBe(line);
  });
});
