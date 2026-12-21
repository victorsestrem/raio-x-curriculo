import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { textToResume } from '../../domain/resume/text-to-resume';
import { DownloadCard } from './DownloadCard';

it('lets the keyboard reach the list of stretches to check, which scrolls', () => {
  const lines = ['Fulana de Tal', 'Analista', 'Resumo', 'SQL'];
  const html = renderToStaticMarkup(
    <DownloadCard
      read={{
        ok: true,
        parsed: textToResume(lines),
        summary: { workCount: 0, educationCount: 0, skillCount: 0, unclassifiedCount: 0 },
        document: { lines: [...lines, 'Tableau <b>'], layout: { kind: 'pdf', pages: [] } },
      }}
      format="BR"
      exportResume={() => Promise.resolve({ ok: false, error: 'failed' })}
    />,
  );
  expect(html).toMatch(/<div[^>]*aria-label="Trechos para conferir"[^>]*tabindex="0"/i);
  expect(html).toContain('“Tableau &lt;b&gt;”');
});
