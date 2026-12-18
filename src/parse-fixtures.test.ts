/// <reference types="node" />
/**
 * Integration: the real libraries (pdf.js, mammoth) read the fictional resumes in fixtures/, and
 * the use case turns them into JSON Resume. Runs in Node, so pdf.js uses its legacy build without
 * a Web Worker and mammoth gets a Buffer; the browser wiring is covered by e2e/resume-reading.spec.ts.
 * It sits next to main.tsx because, like the composition root, it wires adapters to a use case.
 */
import { readFile } from 'node:fs/promises';
import mammoth from 'mammoth';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it } from 'vitest';
import { createParseResume, type ParseResumeResult } from './application/parse-resume';
import type { ResumeParser } from './application/ports/resume-parser';
import { docxHtmlToLines } from './infrastructure/parsing/docx-parser';
import { readPdf } from './infrastructure/parsing/pdf-parser';

const nodePdfParser: ResumeParser = {
  kind: 'pdf',
  extractText: (bytes, limits) => readPdf(pdfjs, bytes, limits),
};

const nodeDocxParser: ResumeParser = {
  kind: 'docx',
  extractText: async (bytes) => {
    const { value } = await mammoth.convertToHtml({ buffer: Buffer.from(bytes) });
    return { lines: docxHtmlToLines(value) };
  },
};

const parseResume = createParseResume([nodePdfParser, nodeDocxParser]);

async function parseFixture(name: string): Promise<ParseResumeResult> {
  const bytes = await readFile(new URL(`../fixtures/${name}`, import.meta.url));
  return parseResume({
    size: bytes.byteLength,
    arrayBuffer: () =>
      Promise.resolve(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)),
  });
}

function parsed(result: ParseResumeResult) {
  if (!result.ok) throw new Error(`expected the resume to be read, got "${result.error}"`);
  return result.parsed.resume;
}

describe('fixtures — Brazilian resume, one column', () => {
  it.each(['br-one-column.pdf', 'br-one-column.docx'])('reads %s', async (name) => {
    const resume = parsed(await parseFixture(name));
    expect(resume.basics).toMatchObject({
      name: 'Fulana de Tal',
      label: 'Analista de Dados',
      email: 'fulana.de.tal@example.com',
      phone: '(11) 90000-0000',
      location: { city: 'Curitiba', region: 'PR' },
    });
    expect(resume.work).toEqual([
      expect.objectContaining({
        position: 'Analista de Dados Pleno',
        name: 'Mercado Exemplo (fictícia)',
        startDate: '2021-03',
        highlights: [
          'Painéis de vendas no Power BI usados por 30 gerentes de loja',
          'Redução de 18% na ruptura de estoque com alertas semanais em SQL',
        ],
      }),
      expect.objectContaining({
        position: 'Assistente de BI',
        name: 'Transportadora Exemplo (fictícia)',
        startDate: '2018-02',
        endDate: '2021-02',
      }),
    ]);
    expect(resume.education).toEqual([
      {
        institution: 'Universidade Estadual Exemplo (fictícia)',
        area: 'Estatística',
        studyType: 'Bacharelado',
        startDate: '2014',
        endDate: '2017',
      },
    ]);
    expect(resume.languages.map((language) => language.language)).toEqual(['Inglês', 'Espanhol']);
  });
});

describe('fixtures — American resume', () => {
  it.each(['us-two-column.pdf', 'us-one-column.docx'])('reads %s', async (name) => {
    const resume = parsed(await parseFixture(name));
    expect(resume.basics.name).toBe('Jane Doe');
    expect(resume.basics.profiles.map((profile) => profile.network)).toEqual(['GitHub']);
    expect(resume.work.map((job) => [job.position, job.name, job.startDate, job.endDate])).toEqual([
      ['Senior Software Engineer', 'Example Corp', '2021-03', undefined],
      ['Software Engineer', 'Example Logistics', '2016-06', '2021-02'],
    ]);
    expect(resume.education[0]).toMatchObject({
      institution: 'University of Example',
      area: 'Computer Science',
    });
    expect(resume.skills.flatMap((skill) => skill.keywords)).toContain('Kubernetes');
  });
});

describe('fixtures — Brazilian resume in a two-column Word table', () => {
  it('reads br-two-column.docx', async () => {
    const resume = parsed(await parseFixture('br-two-column.docx'));
    expect(resume.basics.name).toBe('Beltrano da Silva');
    expect(resume.work.map((job) => job.name)).toEqual([
      'Agência Exemplo (fictícia)',
      'Cooperativa Exemplo (fictícia)',
    ]);
    expect(resume.education[0]).toMatchObject({
      institution: 'Faculdade Exemplo (fictícia)',
      studyType: 'Tecnólogo',
      area: 'Análise e Desenvolvimento de Sistemas',
    });
    expect(resume.skills.map((skill) => skill.name)).toContain('React');
  });
});

describe('fixtures — PDF made of an image', () => {
  it('refuses us-image-only.pdf as an image', async () => {
    expect(await parseFixture('us-image-only.pdf')).toEqual({ ok: false, error: 'image-only' });
  });
});
