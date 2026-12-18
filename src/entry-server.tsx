import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { App } from './ui/App';

/** Renders the page to static HTML at build time, so it has content before JavaScript runs. */
export function render(): string {
  return renderToString(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
