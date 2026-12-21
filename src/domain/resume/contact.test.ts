import { describe, expect, it } from 'vitest';
import { findContact, isContactPiece, removeContactDetails } from './contact';

describe('findContact', () => {
  it('reads a Brazilian header', () => {
    const contact = findContact([
      'Fulana de Tal',
      'Porto Alegre, RS | (11) 90000-0000 | fulana.de.tal@example.com',
      'linkedin.com/in/fulana-de-tal-example',
    ]);
    expect(contact).toEqual({
      email: 'fulana.de.tal@example.com',
      phone: '(11) 90000-0000',
      location: { city: 'Porto Alegre', region: 'RS' },
      profiles: [
        {
          network: 'LinkedIn',
          username: 'fulana-de-tal-example',
          url: 'https://linkedin.com/in/fulana-de-tal-example',
        },
      ],
    });
  });

  it('reads an American header with a personal site and GitHub', () => {
    const contact = findContact([
      'John Doe · Austin, TX · (555) 555-0100',
      'john.doe@example.com · https://example.com/john-doe · github.com/john-doe-example',
    ]);
    expect(contact.email).toBe('john.doe@example.com');
    expect(contact.phone).toBe('(555) 555-0100');
    expect(contact.location).toEqual({ city: 'Austin', region: 'TX' });
    expect(contact.url).toBe('https://example.com/john-doe');
    expect(contact.profiles).toEqual([
      {
        network: 'GitHub',
        username: 'john-doe-example',
        url: 'https://github.com/john-doe-example',
      },
    ]);
  });

  it('does not take library names for links or job titles for places', () => {
    const contact = findContact(['Node.js, Vue.js', 'Engineer, QA']);
    expect(contact).toEqual({ profiles: [] });
  });
});

describe('isContactPiece', () => {
  it.each([
    ['fulana@example.com'],
    ['(11) 90000-0000'],
    ['São Paulo, SP'],
    ['https://example.com'],
  ])('sees %j as contact data', (piece) => {
    expect(isContactPiece(piece)).toBe(true);
  });

  it('sees a job title as not contact data', () => {
    expect(isContactPiece('Analista de Dados')).toBe(false);
  });
});

describe('findContact on a hostile line', () => {
  it.each([
    ['letters', 'a'.repeat(200_000)],
    ['an e-mail start', `${'a'.repeat(200_000)}@`],
    ['a link start', 'a.'.repeat(100_000)],
  ])('stays fast with 200 thousand characters of %s', (_, line) => {
    const started = performance.now();
    findContact([line]);
    expect(performance.now() - started).toBeLessThan(1_000);
  });
});

describe('removeContactDetails', () => {
  it('cuts every e-mail, phone number and link out of a line', () => {
    expect(
      removeContactDetails(
        'Fale comigo: fulana@example.com, (11) 90000-0000 ou +55 11 98888 7777 · linkedin.com/in/fulana · https://fulana.dev/portfolio',
      ),
    ).toBe('Fale comigo: , ou · ·');
  });

  it('cuts addresses, a city with its state and links written with capitals', () => {
    expect(
      removeContactDetails(
        'Endereço: Rua Exemplo, 100, apto 2 | CEP 90000-000 · Mora em Porto Alegre, RS · Fulana.com.br',
      ),
    ).toBe('| · Mora em ·');
  });

  it('leaves a line with no contact details alone, names of tools included', () => {
    const line =
      'Migrei 12 serviços para Node.js e ASP.NET em 2021-2023, com 35% menos custo, no trabalho de rua com 10000 clientes';
    expect(removeContactDetails(line)).toBe(line);
  });
});
