import { fold } from './text';

/**
 * Splits resume text into sections by their headings, in Portuguese and English.
 * Text before the first heading is the header (name, title, contact).
 */

export type SectionKind =
  | 'summary'
  | 'work'
  | 'education'
  | 'skills'
  | 'languages'
  | 'projects'
  | 'certificates'
  /** A heading we know is a section (Interests, Awards…) but that the model does not hold. */
  | 'other';

/** Headings by section, folded (lowercase, no accents). */
/**
 * Personal and contact data, which never go to the AI: after another section, a section of their
 * own keeps them out of Habilidades, with the other leftovers for the score, the robot check and the
 * download.
 */
const PERSONAL_HEADINGS = [
  'dados pessoais',
  'informacoes pessoais',
  'contato',
  'contatos',
  'personal information',
  'personal details',
  'contact',
  'informacoes de contato',
  'contact information',
  'dados pessoais e contato',
] as const;

const HEADINGS: Readonly<Record<SectionKind, readonly string[]>> = {
  summary: [
    'resumo',
    'resumo profissional',
    'perfil',
    'perfil profissional',
    'sobre',
    'sobre mim',
    'objetivo',
    'objetivo profissional',
    'apresentacao',
    'summary',
    'professional summary',
    'profile',
    'about',
    'about me',
    'objective',
  ],
  work: [
    'experiencia',
    'experiencias',
    'experiencia profissional',
    'experiencias profissionais',
    'historico profissional',
    'trajetoria profissional',
    'atuacao profissional',
    'experience',
    'work experience',
    'professional experience',
    'employment',
    'employment history',
    'work history',
    'career history',
  ],
  education: [
    'formacao',
    'formacao academica',
    'formacao e cursos',
    'escolaridade',
    'educacao',
    'education',
    'academic background',
    'academic education',
  ],
  skills: [
    'habilidades',
    'competencias',
    'competencias tecnicas',
    'habilidades tecnicas',
    'conhecimentos',
    'conhecimentos tecnicos',
    'ferramentas',
    'tecnologias',
    'skills',
    'technical skills',
    'core competencies',
    'competencies',
    'tools',
    'technologies',
  ],
  languages: ['idiomas', 'linguas', 'languages', 'language skills'],
  projects: ['projetos', 'projetos relevantes', 'projects', 'selected projects', 'key projects'],
  certificates: [
    'certificacoes',
    'certificados',
    'cursos',
    'cursos e certificacoes',
    'cursos complementares',
    'certifications',
    'certificates',
    'licenses & certifications',
    'licenses and certifications',
    'courses',
    'training',
  ],
  other: [
    'interesses',
    'hobbies',
    'voluntariado',
    'trabalho voluntario',
    'premios',
    'premiacoes',
    'publicacoes',
    'referencias',
    'informacoes adicionais',
    'atividades extracurriculares',
    'interests',
    'volunteer',
    'volunteering',
    'volunteer experience',
    'awards',
    'honors',
    'honors & awards',
    'publications',
    'references',
    'additional information',
    'activities',
    ...PERSONAL_HEADINGS,
  ],
};

const PERSONAL = new Set<string>(PERSONAL_HEADINGS);
const SENTENCE_END = new Set(['contato', 'contatos', 'contact']);

const BY_HEADING: ReadonlyMap<string, SectionKind> = new Map(
  (Object.entries(HEADINGS) as [SectionKind, readonly string[]][]).flatMap(([kind, names]) =>
    names.map((name) => [name, kind] as const),
  ),
);

/** Headings are short; a long line that starts with "Experience" is a sentence, not a heading. */
const MAX_HEADING_LENGTH = 45;

function headingKey(line: string): string {
  return fold(line)
    .replace(/[:.]+$/, '')
    .trim();
}

/** The section a line opens, if the line is a heading. Ignores case, accents and a final colon. */
export function headingKind(line: string): SectionKind | undefined {
  if (line.trim().length > MAX_HEADING_LENGTH) return undefined;
  const key = headingKey(line);
  // "contato." ending a broken sentence is no heading: a single word that can end one needs a
  // capital and no final period. "dados pessoais" is a heading however it is written.
  if (SENTENCE_END.has(key) && (!/^\p{Lu}/u.test(line.trim()) || /\.\s*$/u.test(line))) {
    return undefined;
  }
  return BY_HEADING.get(key);
}

export interface Section {
  readonly kind: SectionKind;
  /** The heading as written in the resume. */
  readonly heading: string;
  readonly lines: readonly string[];
}

export interface SplitResume {
  /** Lines before the first heading. */
  readonly header: readonly string[];
  readonly sections: readonly Section[];
}

export function splitSections(lines: readonly string[]): SplitResume {
  const header: string[] = [];
  const sections: { kind: SectionKind; heading: string; lines: string[] }[] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (line === '') continue;
    const kind = headingKind(line);
    // At the top, these headings are part of the header, where the name and contact are read.
    if (kind && !(sections.length === 0 && PERSONAL.has(headingKey(line)))) {
      sections.push({ kind, heading: line.replace(/:$/, ''), lines: [] });
    } else {
      (sections.at(-1)?.lines ?? header).push(line);
    }
  }
  return { header, sections };
}
