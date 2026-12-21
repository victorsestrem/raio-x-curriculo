import { describe, expect, it } from 'vitest';
import { resumeSchema } from '../resume/resume';
import { resumeToLines } from './resume-lines';

describe('resumeToLines', () => {
  it('lists every field in reading order, tagged with its section', () => {
    const resume = resumeSchema.parse({
      basics: { name: 'Fulana de Tal', label: 'Analista de Dados', summary: 'Foco em BI.' },
      work: [
        {
          position: 'Analista de BI',
          name: 'Distribuidora Exemplo (fictícia)',
          summary: 'Área comercial.',
          highlights: ['Relatórios no Power BI'],
        },
      ],
      education: [
        { studyType: 'Bacharelado', area: 'Estatística', institution: 'Universidade Exemplo' },
      ],
      skills: [{ name: 'Dados', keywords: ['SQL', 'Excel'] }, { name: 'Python' }],
      languages: [{ language: 'Inglês', fluency: 'Intermediário' }],
      projects: [
        { name: 'Painel de vendas', description: 'Painel em Looker', highlights: ['Uso diário'] },
      ],
      certificates: [{ name: 'PL-300', issuer: 'Example Institute' }],
    });

    const lines = resumeToLines({
      resume,
      unclassified: [{ heading: 'Outros', lines: ['Voluntariado em ONG'] }],
    });

    expect(lines.map((line) => `${line.section}: ${line.text}`)).toEqual([
      'basics: Fulana de Tal',
      'basics: Analista de Dados',
      'basics: Foco em BI.',
      'work: Analista de BI · Distribuidora Exemplo (fictícia)',
      'work: Área comercial.',
      'work: Relatórios no Power BI',
      'education: Bacharelado · Estatística · Universidade Exemplo',
      'skills: Dados: SQL, Excel',
      'skills: Python',
      'languages: Inglês · Intermediário',
      'projects: Painel de vendas',
      'projects: Painel em Looker',
      'projects: Uso diário',
      'certificates: PL-300 · Example Institute',
      'other: Outros',
      'other: Voluntariado em ONG',
    ]);
  });

  it('skips empty fields', () => {
    expect(resumeToLines({ resume: resumeSchema.parse({}), unclassified: [] })).toEqual([]);
  });
});
