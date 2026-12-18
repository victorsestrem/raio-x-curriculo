import { describe, expect, it } from 'vitest';
import { findContact, isContactPiece } from './contact';

describe('findContact', () => {
  it('reads a Brazilian header', () => {
    const contact = findContact([
      'Marina Teles',
      'Porto Alegre, RS | (51) 99876-5432 | marina.teles@exemplo.com.br',
      'linkedin.com/in/marina-teles-exemplo',
    ]);
    expect(contact).toEqual({
      email: 'marina.teles@exemplo.com.br',
      phone: '(51) 99876-5432',
      location: { city: 'Porto Alegre', region: 'RS' },
      profiles: [
        {
          network: 'LinkedIn',
          username: 'marina-teles-exemplo',
          url: 'https://linkedin.com/in/marina-teles-exemplo',
        },
      ],
    });
  });

  it('reads an American header with a personal site and GitHub', () => {
    const contact = findContact([
      'Jordan Avery · Austin, TX · +1 512-555-0147',
      'jordan.avery@example.com · https://jordanavery.dev · github.com/jordan-avery-example',
    ]);
    expect(contact.email).toBe('jordan.avery@example.com');
    expect(contact.phone).toBe('+1 512-555-0147');
    expect(contact.location).toEqual({ city: 'Austin', region: 'TX' });
    expect(contact.url).toBe('https://jordanavery.dev/');
    expect(contact.profiles).toEqual([
      {
        network: 'GitHub',
        username: 'jordan-avery-example',
        url: 'https://github.com/jordan-avery-example',
      },
    ]);
  });

  it('does not take library names for links or job titles for places', () => {
    const contact = findContact(['Node.js, Vue.js', 'Engineer, QA']);
    expect(contact).toEqual({ profiles: [] });
  });
});

describe('isContactPiece', () => {
  it.each([['ana@exemplo.com'], ['(11) 3456-7890'], ['São Paulo, SP'], ['https://ana.dev']])(
    'sees %j as contact data',
    (piece) => {
      expect(isContactPiece(piece)).toBe(true);
    },
  );

  it('sees a job title as not contact data', () => {
    expect(isContactPiece('Analista de Dados')).toBe(false);
  });
});
