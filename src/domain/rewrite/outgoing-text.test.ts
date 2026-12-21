import { describe, expect, it } from 'vitest';
import { scrubOutgoingText } from './outgoing-text';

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
  ])('takes the contact details out of “%s”', (text, expected) => {
    expect(scrubOutgoingText(text)).toBe(expected);
  });

  it('keeps known terms, money, years and short numbers', () => {
    const line =
      'Migrei 12 serviços para Node.js, ASP.NET e CI/CD entre 2018-2021, com R$ 1.200.000 de economia e 35% menos custo';
    expect(scrubOutgoingText(line)).toBe(line);
  });

  it('takes out a pair of states, even written like acronyms', () => {
    expect(scrubOutgoingText('Atuei em SP/RJ e com UI/UX')).toBe('Atuei em e com UI/UX');
  });
});
