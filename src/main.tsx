import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import type { ExportResume } from './application/export-resume';
import { createParseResume } from './application/parse-resume';
import { createConnectAi } from './application/rewrite-resume';
import { createDocxParser } from './infrastructure/parsing/docx-parser';
import {
  browserSignInEnvironment,
  createOpenRouterConnector,
  relayOpenRouterCallback,
} from './infrastructure/llm/openrouter-sign-in';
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
  const exports = await import('./create-exports').catch(report('loading what writes'));
  return exports
    ? exports.createExports(report('writing'))(request)
    : { ok: false, error: 'not-loaded' };
};

// The OpenRouter sign-in window comes back here with a code: it hands the code to the page that
// asked for it and closes. The key never touches the address bar or any storage.
relayOpenRouterCallback();
const connectAi = createConnectAi(
  createOpenRouterConnector(
    browserSignInEnvironment(new URL(import.meta.env.BASE_URL, window.location.origin).href),
  ),
  report('rewriting'),
);

const container = document.getElementById('root');
if (!container) {
  throw new Error('Missing #root element in index.html');
}

const app = (
  <StrictMode>
    <App parseResume={parseResume} exportResume={exportResume} connectAi={connectAi} />
  </StrictMode>
);

// The production build ships prerendered HTML (scripts/prerender.mjs); hydrate it.
// The dev server starts from an empty root.
if (container.hasChildNodes()) {
  hydrateRoot(container, app);
} else {
  createRoot(container).render(app);
}
