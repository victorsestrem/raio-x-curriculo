import type { ResumeDocument } from '../../domain/export/resume-document';
import type { DocumentKind } from '../../domain/resume/document-kind';

/**
 * Port: draws a resume document into a file. One adapter per file kind (Word, PDF). The adapter
 * chooses fonts and spacing; what is written, and in which order, was decided by the domain.
 */
export interface DocumentExporter {
  readonly kind: DocumentKind;
  /** Rejects when the file cannot be made (the library did not load, or it failed). */
  draw(document: ResumeDocument): Promise<DrawnFile>;
}

export interface DrawnFile {
  readonly bytes: Uint8Array<ArrayBuffer>;
  /** Characters the file's font does not have, left out of it. */
  readonly missingCharacters: readonly string[];
}
