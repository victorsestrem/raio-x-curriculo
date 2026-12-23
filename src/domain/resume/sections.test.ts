import { describe, expect, it } from 'vitest';
import { headingKind, splitSections } from './sections';

describe('headingKind', () => {
  it.each([
    ['Experiência', 'work'],
    ['EXPERIÊNCIA PROFISSIONAL', 'work'],
    ['Work Experience', 'work'],
    ['Formação Acadêmica:', 'education'],
    ['Education', 'education'],
    ['Habilidades', 'skills'],
    ['Technical Skills', 'skills'],
    ['Idiomas', 'languages'],
    ['Languages', 'languages'],
    ['Resumo', 'summary'],
    ['Professional Summary', 'summary'],
    ['Projetos', 'projects'],
    ['Certificações', 'certificates'],
    ['Licenses & Certifications', 'certificates'],
    ['Interesses', 'other'],
    ['Volunteer Experience', 'other'],
    ['Dados Pessoais', 'other'],
    ['Informações pessoais:', 'other'],
    ['Contatos', 'other'],
    ['Personal Details', 'other'],
    ['Contact', 'other'],
    ['Informações de contato', 'other'],
    ['Contact information', 'other'],
    ['Dados pessoais e contato', 'other'],
  ] as const)('reads %j as %s', (line, kind) => {
    expect(headingKind(line)).toBe(kind);
  });

  it.each([
    ['Experiência com SQL e Power BI em projetos de varejo e indústria por oito anos'],
    ['Analista de BI'],
    [''],
  ])('does not take %j for a heading', (line) => {
    expect(headingKind(line)).toBeUndefined();
  });
});

describe('splitSections', () => {
  it('keeps the lines above the first heading as the header and skips blank lines', () => {
    const { header, sections } = splitSections([
      'Fulana de Tal',
      '',
      'Analista de Dados',
      'Experiência',
      'Analista de BI',
      'Habilidades:',
      'SQL, Power BI',
    ]);
    expect(header).toEqual(['Fulana de Tal', 'Analista de Dados']);
    expect(sections).toEqual([
      { kind: 'work', heading: 'Experiência', lines: ['Analista de BI'] },
      { kind: 'skills', heading: 'Habilidades', lines: ['SQL, Power BI'] },
    ]);
  });
});

describe('a personal heading at the end of a broken sentence', () => {
  it.each(['dados pessoais.', 'informações de contato', 'Contact information.'])(
    'is no heading: %s',
    (line) => {
      expect(headingKind(line)).toBeUndefined();
    },
  );
});
