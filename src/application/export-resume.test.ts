import { describe, expect, it, vi } from 'vitest';
import { textToResume } from '../domain/resume/text-to-resume';
import { createExportResume, reviewExport } from './export-resume';
import { DocumentExportError, type DocumentExporter } from './ports/document-exporter';

const lines = ['Jane Doe', 'Software Engineer', '35 years old', 'Skills', 'SQL'];
const parsed = textToResume(lines);
const bytes = new Uint8Array([1, 2, 3]);

describe('createExportResume', () => {
  it('hands the document to the exporter of the kind and names the file', async () => {
    const draw = vi.fn<DocumentExporter['draw']>(() =>
      Promise.resolve({ bytes, missingCharacters: ['→'] }),
    );
    const exportResume = createExportResume([{ kind: 'pdf', draw }]);
    expect(await exportResume({ parsed, format: 'US', kind: 'pdf' })).toEqual({
      ok: true,
      file: {
        name: 'resume-jane-doe.pdf',
        mimeType: 'application/pdf',
        bytes,
        missingCharacters: ['→'],
      },
    });
    expect(draw.mock.calls[0]?.[0]).toMatchObject({ language: 'en-US', pageSize: 'LETTER' });
  });

  it('answers with a failure when the exporter breaks or does not exist', async () => {
    const onError = vi.fn();
    const broken: DocumentExporter = {
      kind: 'pdf',
      draw: () => Promise.reject(new Error('the library broke')),
    };
    const exportResume = createExportResume([broken], onError);
    expect(await exportResume({ parsed, format: 'BR', kind: 'pdf' })).toEqual({
      ok: false,
      error: 'failed',
    });
    expect(onError).toHaveBeenCalledOnce();
    expect(await exportResume({ parsed, format: 'BR', kind: 'docx' })).toEqual({
      ok: false,
      error: 'failed',
    });
  });

  it.each(['not-loaded', 'too-long'] as const)('passes on the reason "%s"', async (code) => {
    const onError = vi.fn();
    const draw = () => Promise.reject(new DocumentExportError(code));
    const exportResume = createExportResume([{ kind: 'pdf', draw }], onError);
    expect(await exportResume({ parsed, format: 'BR', kind: 'pdf' })).toEqual({
      ok: false,
      error: code,
    });
    expect(onError).not.toHaveBeenCalled();
  });
});

it('reviews what the format takes out and what was lost', () => {
  expect(reviewExport(parsed, [...lines, 'Tableau'], 'US')).toEqual({
    removed: [{ field: 'age', text: '35 years old' }],
    lost: ['Tableau'],
  });
  expect(reviewExport(parsed, lines, 'BR')).toEqual({ removed: [], lost: [] });
});
