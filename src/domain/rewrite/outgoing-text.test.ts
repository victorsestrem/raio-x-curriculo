import { describe, expect, it } from 'vitest';
import { scrubJobText, scrubOutgoingText } from './outgoing-text';

describe('scrubOutgoingText', () => {
  it.each([
    ['Rua das Flores, 120, apto 3 | Batel', '| Batel'],
    ['Moro na 123 Main St, Austin', 'Moro na'],
    ['Base em Curitiba/PR', 'Base em'],
    ['Atendi lojas em São Paulo - SP', 'Atendi lojas em'],
    ['Celular +351 912 345 678 ou Tel: 3333-4444', 'Celular ou'],
    ['Links: linktr.ee/anasouza bit.ly/3xYzAbc ana.ai in/ana-souza', 'Links:'],
    ['LinkedIn: ana-souza · github: ana-souza · @ana_dev', '· ·'],
    ['Escreva para ana [at] mail.com', 'Escreva para'],
    ['Moro na R. das Flores 120 | Batel', 'Moro na | Batel'],
    ['Moro na rua das flores 120 e trabalho no centro', 'Moro na e trabalho no centro'],
    ['Perto da Av Paulista 1000, onde atendi 30 lojas', 'Perto da , onde atendi 30 lojas'],
    ['Moro na rua das flores 120, apto 32, bairro batel e trabalho', 'Moro na e trabalho'],
    ['Moro na Av Paulista 1000 apto 52 desde 2019', 'Moro na desde 2019'],
    ['Perto da Av Paulista 1000', 'Perto da'],
    ['Sítio na Estr. do Mato 50', 'Sítio na'],
    ['GitHub ana-souza e LinkedIn anasouza', 'GitHub e LinkedIn'],
    ['Instagram @ana e Behance ana_design', 'Instagram e Behance'],
    ['Uso GitHub e GitLab', 'Uso GitHub e GitLab'],
    ['linkedin ana-souza e GitHub ana2024', 'linkedin e GitHub'],
    ['GitHub AnaSouza e GitHub (anasouza)', 'GitHub e GitHub'],
    ['ana＠mail.com ou ana%40mail.com', 'ou'],
    ['Escreva para ana (at) mail.com ou ana at mail dot com', 'Escreva para ou'],
    ['Trabalho at Google', 'Trabalho at Google'],
    ['Nascida em 12/03/1990', 'Nascida em'],
  ])('takes the contact details out of “%s”', (text, expected) => {
    expect(scrubOutgoingText(text)).toBe(expected);
  });

  it('keeps known terms, money, years and short numbers', () => {
    const line =
      'Migrei 12 serviços para Node.js, ASP.NET e CI/CD entre 2018-2021, com R$ 1.200.000 de economia e 35% menos custo';
    expect(scrubOutgoingText(line)).toBe(line);
  });

  it('keeps the products named after a network', () => {
    const line =
      'Usei GitHub Actions, GitHub Copilot, LinkedIn Learning, LinkedIn Ads, Instagram Ads e Instagram Insights';
    expect(scrubOutgoingText(line)).toBe(line);
  });

  it('takes out a pair of states, even written like acronyms', () => {
    expect(scrubOutgoingText('Atuei em SP/RJ e com UI/UX')).toBe('Atuei em e com UI/UX');
  });
});

describe('scrubJobText', () => {
  it('keeps the vocabulary with a slash', () => {
    const job = 'Buscamos React/Next.js, SQL/NoSQL e Power BI/Tableau, com CI/CD e R$ 8.000';
    expect(scrubJobText(job)).toBe(job);
  });

  it('takes out e-mails, phones, links and domains', () => {
    expect(
      scrubJobText(
        'Envie para vagas@empresa.com, (11) 3333-4444, https://empresa.com/vagas ou empresa.com.br/jobs',
      ),
    ).toBe('Envie para , ou');
  });
});
