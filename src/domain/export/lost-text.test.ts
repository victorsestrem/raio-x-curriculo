import { describe, expect, it } from 'vitest';
import { textToResume } from '../resume/text-to-resume';
import { findLostLines } from './lost-text';
import { buildResumeDocument } from './resume-document';

const lost = (lines: readonly string[]) =>
  findLostLines(lines, buildResumeDocument(textToResume(lines), 'US'));

describe('findLostLines', () => {
  it('finds nothing when every word is in the document or was removed on purpose', () => {
    expect(
      lost([
        'Jane Doe',
        'Software Engineer',
        '35 years old | Single',
        'Phone: (555) 555-0100 | E-mail: jane.doe@example.com | https://www.linkedin.com/in/jane-doe',
        'Experience',
        'Engineer at Example Corp',
        'Mar 2021 – Present',
        '• Cut checkout latency by 35% by moving fraud checks off',
        'the request path',
        'Hobbies',
        'Chess',
      ]),
    ).toEqual([]);
  });

  it('names the line of the original that did not make it', () => {
    const lines = ['Jane Doe', 'Software Engineer', 'Skills', 'SQL'];
    const built = buildResumeDocument(textToResume(lines), 'US');
    expect(findLostLines([...lines, 'Excel and Tableau'], built)).toEqual(['Excel and Tableau']);
  });
});
