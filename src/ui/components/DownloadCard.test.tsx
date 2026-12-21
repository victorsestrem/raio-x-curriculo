import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { ParsedResume } from '../../application/parse-resume';
import { DownloadCard } from './DownloadCard';

const parsed: ParsedResume = {
  resume: {
    basics: { name: 'Fulana de Tal', profiles: [] },
    work: [],
    education: [],
    skills: [],
    languages: [],
    projects: [],
    certificates: [],
  },
  unclassified: [],
};

it('lets the keyboard reach the list of stretches to check, which scrolls', () => {
  const html = renderToStaticMarkup(
    <DownloadCard
      read={{
        ok: true,
        parsed,
        summary: { workCount: 0, educationCount: 0, skillCount: 0, unclassifiedCount: 0 },
        document: { lines: ['Fulana de Tal', 'Tableau <b>'], layout: { kind: 'pdf', pages: [] } },
      }}
      format="BR"
      exportResume={() => Promise.resolve({ ok: false, error: 'failed' })}
    />,
  );
  expect(html).toMatch(/<div[^>]*aria-label="Trechos para conferir"[^>]*tabindex="0"/i);
  expect(html).toContain('“Tableau &lt;b&gt;”');
});
