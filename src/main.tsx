import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import type { ExportResume } from './application/export-resume';
import { createParseResume } from './application/parse-resume';
import { createDocxParser } from './infrastructure/parsing/docx-parser';
import { createPdfParser } from './infrastructure/parsing/pdf-parser';
import { App } from './ui/App';
import './ui/styles/index.css';

// Composition root: the only place that wires concrete adapters to the use cases.
// In development, a failure with no error code is printed so it can be debugged; the user still
// sees that it did not work. Production stays quiet: the resume's content never goes anywhere.
const report = (action: string) => (error: unknown) => {
  if (import.meta.env.DEV) console.error(`Unexpected failure while ${action} the resume`, error);
};
const parseResume = createParseResume([createPdfParser(), createDocxParser()], report('reading'));
// Loaded by the first download, so the entry page does not carry it.
const exportResume: ExportResume = async (request) => {
  try {
    const { createExports } = await import('./create-exports');
    return await createExports(report('writing'))(request);
  } catch (error) {
    report('loading what writes')(error);
    return { ok: false };
  }
};

const container = document.getElementById('root');
if (!container) {
  throw new Error('Missing #root element in index.html');
}

const app = (
  <StrictMode>
    <App parseResume={parseResume} exportResume={exportResume} />
  </StrictMode>
);

// The production build ships prerendered HTML (scripts/prerender.mjs); hydrate it.
// The dev server starts from an empty root.
if (container.hasChildNodes()) {
  hydrateRoot(container, app);
} else {
  createRoot(container).render(app);
}
