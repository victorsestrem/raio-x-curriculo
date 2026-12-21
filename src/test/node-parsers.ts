/// <reference types="node" />
/**
 * The real readers wired for Node, for the integration tests: pdf.js uses its legacy build without
 * a Web Worker and mammoth gets a Buffer. The browser wiring is covered by the e2e tests.
 */
import { readFile } from 'node:fs/promises';
import mammoth from 'mammoth';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { createParseResume, type ParseResumeResult } from '../application/parse-resume';
import type { ResumeParser } from '../application/ports/resume-parser';
import { readDocxHtml } from '../infrastructure/parsing/docx-parser';
import { readPdf } from '../infrastructure/parsing/pdf-parser';

const nodePdfParser: ResumeParser = {
  kind: 'pdf',
  extractText: (bytes, limits) => readPdf(pdfjs, bytes, limits),
};

const nodeDocxParser: ResumeParser = {
  kind: 'docx',
  extractText: async (bytes) => {
    const { value } = await mammoth.convertToHtml({ buffer: Buffer.from(bytes) });
    return readDocxHtml(value);
  },
};

const parseResume = createParseResume([nodePdfParser, nodeDocxParser]);

export async function parseFixture(name: string): Promise<ParseResumeResult> {
  return parseBytes(await readFile(new URL(`../../fixtures/${name}`, import.meta.url)));
}

export function parseBytes(bytes: Uint8Array<ArrayBuffer>): Promise<ParseResumeResult> {
  return parseResume({
    size: bytes.byteLength,
    arrayBuffer: () =>
      Promise.resolve(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)),
  });
}

/** The lines of each page of a PDF, for checking where the pages break. */
export async function pdfPages(bytes: Uint8Array): Promise<string[][]> {
  const document = await pdfjs.getDocument({ data: bytes.slice(), verbosity: 0 }).promise;
  const pages: string[][] = [];
  for (let number = 1; number <= document.numPages; number++) {
    const { items } = await (await document.getPage(number)).getTextContent();
    const text = items.map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : '') : ''));
    const lines = text.join('').split('\n');
    pages.push(lines.map((line) => line.trim()).filter(Boolean));
  }
  return pages;
}
