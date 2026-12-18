import { describe, expect, it } from 'vitest';
import { detectDocumentKind } from './document-kind';

const bytes = (text: string) => new TextEncoder().encode(text);

describe('detectDocumentKind', () => {
  it('sees a PDF by its %PDF header', () => {
    expect(detectDocumentKind(bytes('%PDF-1.7\n...'))).toBe('pdf');
  });

  it('sees a PDF whose header comes after some leading bytes', () => {
    expect(detectDocumentKind(bytes(`${' '.repeat(200)}%PDF-1.4`))).toBe('pdf');
  });

  it('sees a .docx by its ZIP header', () => {
    expect(detectDocumentKind(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]))).toBe('docx');
  });

  it.each([
    ['plain text', bytes('Fulana de Tal, Analista de Dados')],
    ['an empty file', new Uint8Array()],
    ['a PNG image', new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a])],
    ['%PDF too far into the file', bytes(`${' '.repeat(2000)}%PDF-1.4`)],
  ])('rejects %s', (_label, head) => {
    expect(detectDocumentKind(head)).toBeUndefined();
  });
});
