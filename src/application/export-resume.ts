import { resumeFileName } from '../domain/export/file-name';
import { findLostLines } from '../domain/export/lost-text';
import type { RemovedData } from '../domain/export/personal-data';
import { buildResumeDocument } from '../domain/export/resume-document';
import type { DocumentKind } from '../domain/resume/document-kind';
import type { ParsedResume } from '../domain/resume/resume';
import type { ResumeFormat } from '../domain/resume/resume-format';
import {
  DocumentExportError,
  type DocumentExporter,
  type DocumentExportErrorCode,
} from './ports/document-exporter';

export type { DocumentKind, RemovedData };

const MIME_TYPES: Readonly<Record<DocumentKind, string>> = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pdf: 'application/pdf',
};

export interface ExportRequest {
  readonly parsed: ParsedResume;
  readonly format: ResumeFormat;
  readonly kind: DocumentKind;
}

export interface ExportedFile {
  readonly name: string;
  readonly mimeType: string;
  readonly bytes: Uint8Array<ArrayBuffer>;
  /** Characters the file's font does not have, left out of it. */
  readonly missingCharacters: readonly string[];
}

export type ExportError = DocumentExportErrorCode | 'failed';

export type ExportResult =
  | { readonly ok: true; readonly file: ExportedFile }
  | { readonly ok: false; readonly error: ExportError };

export type ExportResume = (request: ExportRequest) => Promise<ExportResult>;

/**
 * Use case: write the resume that was read as a Word or PDF file, in the chosen format, with no AI
 * and no network. A failure is an answer, never an exception, so the UI always has something to say.
 */
export function createExportResume(
  exporters: readonly DocumentExporter[],
  /** Told what went wrong, for debugging. */
  onUnexpectedError: (error: unknown) => void = () => undefined,
): ExportResume {
  return async ({ parsed, format, kind }) => {
    const exporter = exporters.find((candidate) => candidate.kind === kind);
    if (!exporter) return { ok: false, error: 'failed' };
    try {
      const { document } = buildResumeDocument(parsed, format);
      const drawn = await exporter.draw(document);
      const name = resumeFileName(parsed.resume.basics.name, format, kind);
      return { ok: true, file: { ...drawn, name, mimeType: MIME_TYPES[kind] } };
    } catch (error) {
      if (error instanceof DocumentExportError) return { ok: false, error: error.code };
      onUnexpectedError(error);
      return { ok: false, error: 'failed' };
    }
  };
}

/** What the user should know before downloading. */
export interface ExportReview {
  /** Personal data the format leaves out. */
  readonly removed: readonly RemovedData[];
  /** Lines of the original that did not make it to the file. */
  readonly lost: readonly string[];
}

/** Use case: how the file will differ from the resume that was read (`lines`, as read). */
export function reviewExport(
  parsed: ParsedResume,
  lines: readonly string[],
  format: ResumeFormat,
): ExportReview {
  const built = buildResumeDocument(parsed, format);
  return { removed: built.removed, lost: findLostLines(lines, built) };
}
