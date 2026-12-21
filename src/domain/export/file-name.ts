import type { ResumeFormat } from '../resume/resume-format';
import { fold } from '../resume/text';

const PREFIX: Readonly<Record<ResumeFormat, string>> = { BR: 'curriculo', US: 'resume' };
const MAX_NAME_LENGTH = 60;

/**
 * "curriculo-fulana-de-tal.pdf". The name comes from the file the user dropped, so only plain
 * letters, digits and hyphens get through: no path, no second extension, nothing to escape.
 */
export function resumeFileName(
  name: string | undefined,
  format: ResumeFormat,
  extension: 'docx' | 'pdf',
): string {
  const slug = fold(name ?? '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, MAX_NAME_LENGTH)
    .replace(/^-|-$/g, '');
  return `${[PREFIX[format], slug].filter(Boolean).join('-')}.${extension}`;
}
