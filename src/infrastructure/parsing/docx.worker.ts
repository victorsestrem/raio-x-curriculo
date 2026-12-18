import mammoth from 'mammoth';

/**
 * Web Worker that reads a .docx with mammoth. Runs off the main thread so the page stays responsive
 * and `docx-parser.ts` can terminate it when the time limit runs out.
 *
 * It asks mammoth for HTML rather than raw text: raw text drops list markers, and a bullet that
 * loses its "•" looks like a job title to the parsing rules. Images are left out.
 */

/** Message the worker sends back: the HTML, or a failure with no detail (the file is untrusted). */
export type DocxWorkerReply = { readonly ok: true; readonly html: string } | { readonly ok: false };

const skipImages = mammoth.images.imgElement(() => Promise.resolve({ src: '' }));

addEventListener('message', (event: MessageEvent<ArrayBuffer>) => {
  mammoth.convertToHtml({ arrayBuffer: event.data }, { convertImage: skipImages }).then(
    (result) => reply({ ok: true, html: result.value }),
    () => reply({ ok: false }),
  );
});

function reply(message: DocxWorkerReply): void {
  postMessage(message);
}
