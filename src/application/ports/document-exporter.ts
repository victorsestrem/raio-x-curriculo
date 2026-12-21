import type { ResumeDocument } from '../../domain/export/resume-document';
import type { DocumentKind } from '../../domain/resume/document-kind';

/**
 * Port: draws a resume document into a file. One adapter per file kind (Word, PDF). The adapter
 * chooses fonts and spacing; what is written, and in which order, was decided by the domain.
 */
export interface DocumentExporter {
  readonly kind: DocumentKind;
  /** Rejects when the file cannot be made, with a `DocumentExportError` when the reason is known. */
  draw(document: ResumeDocument): Promise<DrawnFile>;
}

export interface DrawnFile {
  readonly bytes: Uint8Array<ArrayBuffer>;
  /** Characters the file's font does not have, left out of it. */
  readonly missingCharacters: readonly string[];
}

/** The library did not arrive (no connection), or there is more text than the file kind can take. */
export type DocumentExportErrorCode = 'not-loaded' | 'too-long';

export class DocumentExportError extends Error {
  readonly code: DocumentExportErrorCode;

  constructor(code: DocumentExportErrorCode, options?: ErrorOptions) {
    super(`The document was not written: ${code}`, options);
    this.name = 'DocumentExportError';
    this.code = code;
  }
}

/** Awaits what an exporter loads on demand; only a failure here is a problem of connection. */
export async function whenLoaded<T>(loading: Promise<T>): Promise<T> {
  try {
    return await loading;
  } catch (cause) {
    throw new DocumentExportError('not-loaded', { cause });
  }
}
