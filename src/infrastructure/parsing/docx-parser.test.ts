import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDocxParser, docxHtmlToLayout, docxHtmlToLines } from './docx-parser';
import type { DocxWorkerReply } from './docx.worker';

describe('docxHtmlToLines', () => {
  it('gives one line per paragraph and heading, and marks list items as bullets', () => {
    const html =
      '<h1>Fulana de Tal</h1><p>Analista de <strong>Dados</strong></p>' +
      '<h2>Experiência</h2><ul><li>Relatórios no Power BI</li><li>Migração para o BigQuery</li></ul>';
    expect(docxHtmlToLines(html)).toEqual([
      'Fulana de Tal',
      'Analista de Dados',
      'Experiência',
      '• Relatórios no Power BI',
      '• Migração para o BigQuery',
    ]);
  });

  it('reads each table cell as its own lines, as a two-column layout comes out', () => {
    const html =
      '<table><tr><td><p>Experiência</p><p>Analista</p></td><td><p>Habilidades</p><p>SQL</p></td></tr></table>';
    expect(docxHtmlToLines(html)).toEqual(['Experiência', 'Analista', 'Habilidades', 'SQL']);
  });

  it('decodes entities and drops empty paragraphs and images', () => {
    const html =
      '<p>P&amp;D &lt;3 &#233;quipe &#x2014; R&amp;D</p><p></p><p><img src="" /></p><p>x&unknown;</p>';
    expect(docxHtmlToLines(html)).toEqual(['P&D <3 équipe — R&D', 'x&unknown;']);
  });
});

describe('docxHtmlToLayout', () => {
  const cell = (lines: number) => `<td>${'<p>texto</p>'.repeat(lines)}</td>`;

  it('finds nothing in plain text, even when the text mentions tags', () => {
    expect(docxHtmlToLayout('<p>Uso de &lt;table&gt; e &lt;img&gt;</p>')).toEqual({
      kind: 'docx',
      tableCount: 0,
      columnTableCount: 0,
      imageCount: 0,
    });
  });

  it('tells a table used as columns from a table of data', () => {
    const data = `<table><tr>${cell(1)}${cell(1)}</tr><tr>${cell(1)}${cell(4)}</tr></table>`;
    const columns = `<table><tr>${cell(5)}${cell(3)}</tr></table>`;
    expect(docxHtmlToLayout(data)).toMatchObject({ tableCount: 1, columnTableCount: 0 });
    expect(docxHtmlToLayout(data + columns)).toMatchObject({ tableCount: 2, columnTableCount: 1 });
  });

  it('counts a table inside a table on its own', () => {
    const inner = `<table><tr>${cell(3)}${cell(3)}</tr></table>`;
    const outer = `<table><tr><td>${inner}</td>${cell(1)}</tr></table>`;
    expect(docxHtmlToLayout(outer)).toMatchObject({ tableCount: 2, columnTableCount: 1 });
  });

  it('counts images', () => {
    expect(docxHtmlToLayout('<p><img src="" /></p><p>Fulana</p>').imageCount).toBe(1);
  });
});

/** A Worker stand-in: `reply` decides what it answers, or nothing at all. */
function fakeWorker(reply?: DocxWorkerReply) {
  const worker = {
    onmessage: null as ((event: MessageEvent<DocxWorkerReply>) => void) | null,
    onerror: null as ((event: ErrorEvent) => void) | null,
    terminate: vi.fn(),
    postMessage: vi.fn(() => {
      if (reply) queueMicrotask(() => worker.onmessage?.({ data: reply } as MessageEvent));
    }),
  };
  return worker;
}

describe('createDocxParser', () => {
  const limits = { maxPages: 10, timeoutMs: 10_000 };

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reads the reply and terminates the worker', async () => {
    const worker = fakeWorker({ ok: true, html: '<p>Fulana de Tal</p>' });
    const parser = createDocxParser(() => worker as unknown as Worker);
    await expect(parser.extractText(new ArrayBuffer(8), limits)).resolves.toEqual({
      lines: ['Fulana de Tal'],
      layout: { kind: 'docx', tableCount: 0, columnTableCount: 0, imageCount: 0 },
    });
    expect(worker.terminate).toHaveBeenCalled();
  });

  it('says "unreadable" when mammoth fails, and terminates the worker', async () => {
    const worker = fakeWorker({ ok: false });
    const parser = createDocxParser(() => worker as unknown as Worker);
    await expect(parser.extractText(new ArrayBuffer(8), limits)).rejects.toMatchObject({
      code: 'unreadable',
    });
    expect(worker.terminate).toHaveBeenCalled();
  });

  it('terminates a worker that never answers when time runs out', async () => {
    vi.useFakeTimers();
    const worker = fakeWorker();
    const parser = createDocxParser(() => worker as unknown as Worker);
    const settled = expect(parser.extractText(new ArrayBuffer(8), limits)).rejects.toMatchObject({
      code: 'timeout',
    });
    await vi.advanceTimersByTimeAsync(limits.timeoutMs);
    await settled;
    expect(worker.terminate).toHaveBeenCalled();
  });
});
