/// <reference types="node" />
/**
 * Integration: the fictional resumes are written with the real libraries (docx, pdfmake) and read
 * back with our own readers. The file must say the same thing, in the same order, and must not have
 * the problems this app warns other people about.
 */
import { describe, expect, it } from 'vitest';
import { checkAtsReadability } from './application/check-ats-readability';
import type { ParseResumeResult } from './application/parse-resume';
import { createExports } from './create-exports';
import { buildResumeDocument } from './domain/export/resume-document';
import type { ParsedResume } from './domain/resume/resume';
import type { ResumeFormat } from './domain/resume/resume-format';
import { textToResume } from './domain/resume/text-to-resume';
import { parseBytes, parseFixture, pdfPages } from './test/node-parsers';

const exportResume = createExports((error) => {
  throw error;
});

async function write(parsed: ParsedResume, format: ResumeFormat, kind: 'docx' | 'pdf') {
  const result = await exportResume({ parsed, format, kind });
  if (!result.ok) throw new Error(`the ${kind} file was not made`);
  return result.file;
}

function opened(result: ParseResumeResult) {
  if (!result.ok) throw new Error(`expected the resume to be read, got "${result.error}"`);
  return result;
}

/** Every word in order: line breaks and bullets are layout, the words are the resume. */
const words = (lines: readonly string[]) =>
  lines
    .join(' ')
    .split(/[\s•]+/)
    .filter(Boolean);

const wordsOf = (parsed: ParsedResume, format: ResumeFormat) =>
  words(buildResumeDocument(parsed, format).document.blocks.map(({ text }) => text));

const fixtures = [
  'br-one-column.pdf',
  'br-one-column.docx',
  'br-two-column.docx',
  'us-one-column.docx',
  'us-two-column.pdf',
  'us-right-dates.pdf',
  'us-bullet-list.pdf',
];
const files = (['BR', 'US'] as const).flatMap((format) =>
  (['docx', 'pdf'] as const).map((kind) => ({ format, kind })),
);

describe.each(files)('a $kind file in the $format format', ({ format, kind }) => {
  it.each(fixtures)('says the same as %s and reads back as the same resume', async (name) => {
    const { parsed } = opened(await parseFixture(name));
    const file = await write(parsed, format, kind);
    expect(file.missingCharacters).toEqual([]);

    const again = opened(await parseBytes(file.bytes));
    expect(words(again.document.lines)).toEqual(wordsOf(parsed, format));
    expect(again.parsed.resume).toEqual(parsed.resume);
    expect(checkAtsReadability(again.document).toFix).toEqual([]);
  });

  it('writes accents, symbols and what looks like markup as plain text', async () => {
    const parsed = textToResume(
      [
        'Łukasz Conceição D’Ávila',
        'Engenheiro de Dados & IA',
        'Resumo',
        'Ação, “aspas”, travessão — meta ≥ 90% – café, pingüim, ﬁltro e office por R$ 5 mil ou 3 €',
        'Experiência',
        'Engenheiro — Empresa Exemplo (fictícia) | 01/2020 – atual',
        '• <b>negrito</b> &amp; <script>alert(1)</script> {{chave}} ${x} \\n %s ]]>',
        '• C++, C#, .NET e _sublinhado_ **forte**',
      ],
      { wholeParagraphs: true },
    );
    const file = await write(parsed, format, kind);
    const again = opened(await parseBytes(file.bytes));
    expect(words(again.document.lines)).toEqual(wordsOf(parsed, format));
  });

  it('makes a file that opens from a resume with only a name', async () => {
    const parsed = textToResume(['Jane Doe']);
    expect((await write(parsed, format, kind)).bytes.length).toBeGreaterThan(500);
  });
});

it('leaves out of the PDF the characters its font lacks, and says which', async () => {
  const parsed = textToResume(['Jane Doe', 'Engineer', 'Skills', 'SQL → BI ✓ 数据']);
  const pdf = await write(parsed, 'US', 'pdf');
  expect(pdf.missingCharacters).toEqual(['→', '✓', '数', '据']);
  expect((await pdfPages(pdf.bytes)).flat()).toContain('SQL BI');
  expect((await write(parsed, 'US', 'docx')).missingCharacters).toEqual([]);
});

describe('a long resume', () => {
  const jobs = Array.from({ length: 40 }, (_, index) => [
    `Job Title ${String(index)} — Example Corp ${String(index)}`,
    '01/2020 – 02/2021',
    ...Array.from(
      { length: 1 + (index % 4) },
      (_bullet, bullet) => `• Bullet ${String(bullet)} of job ${String(index)} with some words`,
    ),
  ]);
  const parsed = textToResume(['Jane Doe', 'Engineer', 'Experience', ...jobs.flat()]);

  it('never leaves a title, or its dates, at the end of a page', async () => {
    const pages = await pdfPages((await write(parsed, 'US', 'pdf')).bytes);
    expect(pages.length).toBeGreaterThan(2);
    for (const page of pages.slice(0, -1)) expect(page.at(-1)).toMatch(/Bullet/);
    expect(words(pages.flat())).toEqual(wordsOf(parsed, 'US'));
  });

  it.each([
    ['one endless word', 'W'.repeat(59_000)],
    ['one endless paragraph', 'a é '.repeat(14_700)],
    ['endless paragraph of long words', `${'Wç'.repeat(60)} `.repeat(480)],
  ])('is written fast, and whole, when it is %s', async (_name, text) => {
    const huge = textToResume(['Resumo', text], { wholeParagraphs: true });
    const startedAt = performance.now();
    const { bytes } = await write(huge, 'BR', 'pdf');
    expect(performance.now() - startedAt).toBeLessThan(5_000);
    const letters = (await pdfPages(bytes)).flat().join('').replace(/\s/g, '');
    expect(letters).toBe(`ResumoProfissional${text.replace(/\s/g, '')}`);
  });

  it('is refused as a PDF, with the reason, and still written in Word', async () => {
    const huge = textToResume(['Resumo', ...Array<string>(70).fill('palavra '.repeat(120))]);
    const request = { parsed: huge, format: 'BR' } as const;
    expect(await exportResume({ ...request, kind: 'pdf' })).toEqual({
      ok: false,
      error: 'too-long',
    });
    expect(await exportResume({ ...request, kind: 'docx' })).toMatchObject({ ok: true });
  });

  it('writes far more text than any resume has in a few seconds', async () => {
    const huge = textToResume(['Resumo', ...Array<string>(600).fill(`• ${'palavra '.repeat(12)}`)]);
    const startedAt = performance.now();
    await write(huge, 'BR', 'pdf');
    expect(performance.now() - startedAt).toBeLessThan(8_000);
  });
});
