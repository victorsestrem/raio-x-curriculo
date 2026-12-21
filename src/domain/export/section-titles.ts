import type { SectionKind } from '../resume/sections';
import type { ResumeFormatRules } from '../resume/resume-format';
import { fold } from '../resume/text';

type Language = ResumeFormatRules['headingLanguage'];
type Titles = Readonly<Record<Language, string>>;

const titles = (portuguese: string, english: string): Titles => ({
  'pt-BR': portuguese,
  'en-US': english,
});

/** Titles an ATS knows; our own reader knows them all too (`resume/sections.ts`). */
const SECTION_TITLES: Readonly<Record<Exclude<SectionKind, 'other'>, Titles>> = {
  summary: titles('Resumo Profissional', 'Summary'),
  work: titles('Experiência Profissional', 'Experience'),
  education: titles('Formação Acadêmica', 'Education'),
  skills: titles('Habilidades', 'Skills'),
  languages: titles('Idiomas', 'Languages'),
  certificates: titles('Cursos e Certificações', 'Certifications'),
  projects: titles('Projetos', 'Projects'),
};

export function sectionTitle(kind: Exclude<SectionKind, 'other'>, language: Language): string {
  return SECTION_TITLES[kind][language];
}

/** The last section: text that had no title in the resume. */
export const OTHER_TEXT_TITLE = titles('Informações Adicionais', 'Additional Information');

/** Sections the model does not hold, with the titles they are known by. */
const OTHER_SECTIONS: readonly (readonly [Titles, readonly string[]])[] = [
  [titles('Interesses', 'Interests'), ['interesses', 'hobbies', 'interests']],
  [
    titles('Trabalho Voluntário', 'Volunteer Experience'),
    ['voluntariado', 'trabalho voluntario', 'volunteer', 'volunteering', 'volunteer experience'],
  ],
  [titles('Prêmios', 'Awards'), ['premios', 'premiacoes', 'awards', 'honors', 'honors & awards']],
  [titles('Publicações', 'Publications'), ['publicacoes', 'publications']],
  [titles('Referências', 'References'), ['referencias', 'references']],
  [
    titles('Atividades Extracurriculares', 'Activities'),
    ['atividades extracurriculares', 'activities'],
  ],
  [OTHER_TEXT_TITLE, ['informacoes adicionais', 'additional information']],
];

/** "Interesses" → "Interests" in a US resume. A title we do not know stays as it was written. */
export function translateOtherHeading(heading: string, language: Language): string {
  const key = fold(heading).replace(/[:.]+$/, '');
  return OTHER_SECTIONS.find(([, names]) => names.includes(key))?.[0][language] ?? heading;
}
