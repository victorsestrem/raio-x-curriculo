import { expect, it } from 'vitest';
import { resumeFileName } from './file-name';

it.each([
  ['Fulana de Tal', 'BR', 'pdf', 'curriculo-fulana-de-tal.pdf'],
  ['João D’Ávila', 'BR', 'docx', 'curriculo-joao-d-avila.docx'],
  ['Jane Doe', 'US', 'docx', 'resume-jane-doe.docx'],
  [undefined, 'US', 'pdf', 'resume.pdf'],
  ['李', 'BR', 'pdf', 'curriculo.pdf'],
  ['../../etc/passwd\u0000.exe', 'BR', 'pdf', 'curriculo-etc-passwd-exe.pdf'],
  ['a'.repeat(500), 'US', 'pdf', `resume-${'a'.repeat(60)}.pdf`],
] as const)('%s (%s, %s) → %s', (name, format, extension, expected) => {
  expect(resumeFileName(name, format, extension)).toBe(expected);
});
