import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/**
 * The Content-Security-Policy lives in index.html so it ships with the static build.
 * The dev server needs inline scripts (React Fast Refresh) and a WebSocket (HMR),
 * so the policy is removed while serving locally. `preview` and production keep it.
 */
function stripCspInDev(): Plugin {
  return {
    name: 'strip-csp-in-dev',
    apply: 'serve',
    transformIndexHtml(html) {
      return html.replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>/, '');
    },
  };
}

export default defineConfig({
  // GitHub Pages serves the project at https://<user>.github.io/raio-x-curriculo/
  base: '/raio-x-curriculo/',
  plugins: [react(), tailwindcss(), stripCspInDev()],
  build: {
    target: 'es2023',
    sourcemap: true,
  },
  // The resume readers run in module workers (src/infrastructure/parsing/*), built as ES modules.
  worker: {
    format: 'es',
  },
});
