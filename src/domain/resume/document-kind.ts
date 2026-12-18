/**
 * Which reader a resume file needs, decided by its first bytes and not by its name: a file called
 * "cv.pdf" may be anything, and the browser's MIME type comes from the extension too.
 */
export type DocumentKind = 'pdf' | 'docx';

/** "%PDF" may come after some junk bytes; PDF readers look within the first 1024 bytes. */
const PDF_SEARCH_WINDOW = 1024;
const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46];
/** A .docx file is a ZIP archive: "PK\x03\x04". */
const ZIP_MAGIC = [0x50, 0x4b, 0x03, 0x04];

export function detectDocumentKind(head: Uint8Array): DocumentKind | undefined {
  if (startsWith(head, ZIP_MAGIC, 0)) return 'docx';
  const last = Math.min(head.length - PDF_MAGIC.length, PDF_SEARCH_WINDOW);
  for (let offset = 0; offset <= last; offset++) {
    if (startsWith(head, PDF_MAGIC, offset)) return 'pdf';
  }
  return undefined;
}

function startsWith(bytes: Uint8Array, magic: readonly number[], offset: number): boolean {
  return magic.every((byte, index) => bytes[offset + index] === byte);
}
