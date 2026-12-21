import { describe, expect, it, vi } from 'vitest';
import { RESUME_LIMITS, createParseResume, type ResumeFile } from './parse-resume';
import type { ReadDocument } from '../domain/ats/document';
import { ResumeParseError, type ResumeParser } from './ports/resume-parser';

const PDF_HEAD = '%PDF-1.7\n';
const ZIP_HEAD = 'PK\u0003\u0004';

function file(content: string, size?: number): ResumeFile {
  const bytes = new TextEncoder().encode(content);
  return {
    size: size ?? bytes.byteLength,
    arrayBuffer: () => Promise.resolve(bytes.buffer),
  };
}

const LAYOUT: Readonly<Record<ResumeParser['kind'], ReadDocument['layout']>> = {
  pdf: { kind: 'pdf', pages: [{ characters: 1, twoColumns: false, hasImage: true }] },
  docx: { kind: 'docx', tableCount: 0, columnTableCount: 0, imageCount: 0 },
};

function parser(kind: ResumeParser['kind'], lines: readonly string[]): ResumeParser {
  return { kind, extractText: vi.fn(() => Promise.resolve({ lines, layout: LAYOUT[kind] })) };
}

const resumeLines = [
  'Fulana de Tal',
  'Analista de Dados',
  'Experiência',
  'Analista de BI — Distribuidora Exemplo (fictícia) | mar/2021 – atual',
  'Formação',
  'Estatística — Universidade Exemplo (fictícia) | 2019',
  'Habilidades',
  'SQL, Power BI, Excel',
];

describe('ParseResume', () => {
  it('reads a PDF with the PDF parser and summarizes it', async () => {
    const pdf = parser('pdf', resumeLines);
    const docx = parser('docx', []);
    const result = await createParseResume([pdf, docx])(file(PDF_HEAD));

    expect(result).toMatchObject({
      ok: true,
      summary: {
        name: 'Fulana de Tal',
        workCount: 1,
        educationCount: 1,
        skillCount: 3,
        unclassifiedCount: 0,
      },
      document: { lines: resumeLines, layout: LAYOUT.pdf },
    });
    expect(pdf.extractText).toHaveBeenCalledWith(expect.any(ArrayBuffer), RESUME_LIMITS);
    expect(docx.extractText).not.toHaveBeenCalled();
  });

  it('picks the parser by content, not by file name', async () => {
    const docx = parser('docx', resumeLines);
    const result = await createParseResume([parser('pdf', []), docx])(file(ZIP_HEAD));
    expect(result.ok).toBe(true);
    expect(docx.extractText).toHaveBeenCalledOnce();
  });

  it('refuses a file over 10 MB before reading it', async () => {
    const big = { size: RESUME_LIMITS.maxBytes + 1, arrayBuffer: vi.fn() };
    const result = await createParseResume([parser('pdf', resumeLines)])(big);
    expect(result).toEqual({ ok: false, error: 'too-large' });
    expect(big.arrayBuffer).not.toHaveBeenCalled();
  });

  it('refuses a file that is neither PDF nor DOCX', async () => {
    const result = await createParseResume([parser('pdf', resumeLines)])(file('just text'));
    expect(result).toEqual({ ok: false, error: 'unsupported' });
  });

  it('says a PDF with almost no text is an image, and hands over what was read', async () => {
    const result = await createParseResume([parser('pdf', ['', '  ', '1'])])(file(PDF_HEAD));
    expect(result).toEqual({
      ok: false,
      error: 'image-only',
      document: { lines: ['', '  ', '1'], layout: LAYOUT.pdf },
    });
  });

  it('reads a 199 thousand character line in under a second', async () => {
    const huge = `Fulana de Tal ${'palavra'.repeat(28_000)} fim`;
    const started = performance.now();
    const result = await createParseResume([parser('docx', [huge])])(file(ZIP_HEAD));
    expect(performance.now() - started).toBeLessThan(1_000);
    expect(result.ok).toBe(true);
  });

  it('reads a long paragraph with spaces in under a second', async () => {
    const huge = 'muito texto sem seção '.repeat(9_000);
    const started = performance.now();
    const result = await createParseResume([parser('docx', [huge])])(file(ZIP_HEAD));
    expect(performance.now() - started).toBeLessThan(1_000);
    expect(result.ok).toBe(true);
  });

  it('refuses more text than any resume holds', async () => {
    const result = await createParseResume([parser('docx', ['a'.repeat(1_000_000)])])(
      file(ZIP_HEAD),
    );
    expect(result).toEqual({ ok: false, error: 'too-long' });
  });

  it('says an empty Word file is unreadable', async () => {
    const result = await createParseResume([parser('docx', [])])(file(ZIP_HEAD));
    expect(result).toEqual({ ok: false, error: 'unreadable' });
  });

  it('passes the error code of a parser failure through', async () => {
    const failing: ResumeParser = {
      kind: 'pdf',
      extractText: () => Promise.reject(new ResumeParseError('too-many-pages')),
    };
    const result = await createParseResume([failing])(file(PDF_HEAD));
    expect(result).toEqual({ ok: false, error: 'too-many-pages' });
  });

  it('turns an unexpected failure into "unreadable"', async () => {
    const failing: ResumeParser = {
      kind: 'pdf',
      extractText: () => Promise.reject(new Error('Invalid PDF structure')),
    };
    const onUnexpectedError = vi.fn();
    const result = await createParseResume([failing], onUnexpectedError)(file(PDF_HEAD));
    expect(result).toEqual({ ok: false, error: 'unreadable' });
    expect(onUnexpectedError).toHaveBeenCalledWith(new Error('Invalid PDF structure'));
  });

  it('does not report the failures it has a code for', async () => {
    const onUnexpectedError = vi.fn();
    await createParseResume([parser('docx', [])], onUnexpectedError)(file(ZIP_HEAD));
    expect(onUnexpectedError).not.toHaveBeenCalled();
  });
});
