import { describe, expect, it } from 'vitest';
import {
  DEFAULT_RESUME_FORMAT,
  RESUME_FORMATS,
  isFieldAllowed,
  parseResumeFormat,
  rulesFor,
} from './resume-format';

describe('parseResumeFormat', () => {
  it.each([
    ['BR', 'BR'],
    ['US', 'US'],
    ['us', 'US'],
    ['  br ', 'BR'],
  ] as const)('reads %j as %s', (input, expected) => {
    expect(parseResumeFormat(input)).toBe(expected);
  });

  it.each([['UK'], [''], [null], [undefined], [42], [{ format: 'US' }]])(
    'falls back to the default for %j',
    (input) => {
      expect(parseResumeFormat(input)).toBe(DEFAULT_RESUME_FORMAT);
    },
  );
});

describe('rulesFor', () => {
  it('defines rules for every supported format', () => {
    for (const format of RESUME_FORMATS) {
      expect(rulesFor(format)).toBeDefined();
    }
  });

  it('writes section headings in the language of each market', () => {
    expect(rulesFor('BR').headingLanguage).toBe('pt-BR');
    expect(rulesFor('US').headingLanguage).toBe('en-US');
  });
});

describe('isFieldAllowed', () => {
  it('never allows Brazilian ID numbers, in either format', () => {
    for (const format of RESUME_FORMATS) {
      expect(isFieldAllowed(format, 'nationalId')).toBe(false);
      expect(isFieldAllowed(format, 'taxId')).toBe(false);
    }
  });

  it('keeps age, birth date and marital status out of US resumes only', () => {
    for (const field of ['age', 'birthDate', 'maritalStatus'] as const) {
      expect(isFieldAllowed('US', field)).toBe(false);
      expect(isFieldAllowed('BR', field)).toBe(true);
    }
  });

  it('allows a photo on a BR resume only when the job asks for one', () => {
    expect(isFieldAllowed('BR', 'photo')).toBe(false);
    expect(isFieldAllowed('BR', 'photo', { jobAsksForPhoto: true })).toBe(true);
  });

  it('never allows a photo on a US resume, even when the job asks', () => {
    expect(isFieldAllowed('US', 'photo', { jobAsksForPhoto: true })).toBe(false);
  });
});
