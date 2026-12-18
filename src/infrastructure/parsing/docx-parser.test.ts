import { describe, expect, it } from 'vitest';
import { docxHtmlToLines } from './docx-parser';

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
