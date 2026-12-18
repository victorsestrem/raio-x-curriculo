// Injects the statically rendered app into dist/index.html after `vite build`.
// Search engines, link previews and slow phones get the full page before JavaScript loads.
import { readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const indexPath = `${root}dist/index.html`;
const ssrDir = `${root}dist-ssr`;
const placeholder = '<div id="root"></div>';

const { render } = await import(`${ssrDir}/entry-server.js`);
const template = await readFile(indexPath, 'utf8');

if (!template.includes(placeholder)) {
  throw new Error(`prerender: ${placeholder} not found in dist/index.html`);
}

// A replacer function keeps `$&`, `$1`… in the rendered HTML from being read as patterns.
const html = render();
await writeFile(
  indexPath,
  template.replace(placeholder, () => `<div id="root">${html}</div>`),
);
await rm(ssrDir, { recursive: true, force: true });
console.log('prerender: dist/index.html now ships the rendered page');
