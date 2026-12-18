import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { createParseResume } from './application/parse-resume';
import { createDocxParser } from './infrastructure/parsing/docx-parser';
import { createPdfParser } from './infrastructure/parsing/pdf-parser';
import { App } from './ui/App';
import './ui/styles/index.css';

// Composition root: the only place that wires concrete adapters to the use cases.
// In development, a failure with no error code is printed so it can be debugged; the user still
// sees "unreadable". Production stays quiet: the resume's content never goes anywhere.
const parseResume = createParseResume([createPdfParser(), createDocxParser()], (error) => {
  if (import.meta.env.DEV) console.error('Unexpected failure while reading the resume', error);
});

const container = document.getElementById('root');
if (!container) {
  throw new Error('Missing #root element in index.html');
}

const app = (
  <StrictMode>
    <App parseResume={parseResume} />
  </StrictMode>
);

// The production build ships prerendered HTML (scripts/prerender.mjs); hydrate it.
// The dev server starts from an empty root.
if (container.hasChildNodes()) {
  hydrateRoot(container, app);
} else {
  createRoot(container).render(app);
}
