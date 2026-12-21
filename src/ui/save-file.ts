import type { ExportedFile } from '../application/export-resume';

/** Hands a file made in the page to the browser's downloads. Nothing goes through the network. */
export function saveFile({ bytes, mimeType, name }: ExportedFile): void {
  const url = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Safari starts the download after the click returns, so the address must outlive it.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
}
