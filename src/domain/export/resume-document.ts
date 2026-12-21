import type { IsoDate, ParsedResume, UnclassifiedBlock } from '../resume/resume';
import { rulesFor, type ResumeFormat, type ResumeFormatRules } from '../resume/resume-format';
import { headingKind, type SectionKind } from '../resume/sections';
import { isBullet, stripBullet } from '../resume/text';
import { createPersonalDataFilter, type RemovedData } from './personal-data';
import { OTHER_TEXT_TITLE, sectionTitle, translateOtherHeading } from './section-titles';

/**
 * A resume ready to be drawn: blocks of plain text in reading order. The Word and the PDF adapters
 * only draw this list, so the two files always say the same thing.
 */
export interface ResumeDocument {
  readonly language: ResumeFormatRules['headingLanguage'];
  readonly pageSize: ResumeFormatRules['pageSize'];
  /** The person's name, for the file's properties. */
  readonly title?: string;
  readonly blocks: readonly DocumentBlock[];
}

export type BlockKind =
  | 'name'
  | 'headline'
  | 'contact'
  | 'section'
  /** The title of a job, a course or a project. */
  | 'entry'
  | 'dates'
  | 'paragraph'
  | 'bullet';

export interface DocumentBlock {
  readonly kind: BlockKind;
  readonly text: string;
}

/** Whether a block must not be the last one of a page: what it announces comes right below. */
export function keepsWithNext(blocks: readonly DocumentBlock[], index: number): boolean {
  const next = blocks[index + 1]?.kind;
  switch (blocks[index]?.kind) {
    case 'section':
      return true;
    case 'entry':
    case 'dates':
      return next === 'dates' || next === 'paragraph' || next === 'bullet';
    default:
      return false;
  }
}

export interface BuiltDocument {
  readonly document: ResumeDocument;
  /** What the format's rules took out, as it was written. */
  readonly removed: readonly RemovedData[];
}

/** The order of the sections, the same in both formats. */
const SECTION_ORDER = [
  'summary',
  'work',
  'education',
  'skills',
  'languages',
  'certificates',
  'projects',
] as const satisfies readonly SectionKind[];

/**
 * Lays the resume out in a format. Only the section titles and the way dates are written change
 * with it: the content is never translated, reworded or completed. Text the reader could not place
 * goes to the section it came from, to a section with its own title, or to a last one.
 */
export function buildResumeDocument(
  { resume, unclassified }: ParsedResume,
  format: ResumeFormat,
): BuiltDocument {
  const { headingLanguage: language, pageSize } = rulesFor(format);
  const { basics } = resume;
  const personalData = createPersonalDataFilter(format);
  const blocks: DocumentBlock[] = [];
  const add = (kind: BlockKind, value: string | undefined, loose = false) => {
    const text = personalData.strip(cleanText(value ?? ''), { loose });
    if (text !== '') blocks.push({ kind, text });
  };
  const addEntry = (titles: readonly (string | undefined)[], dates: Dates, details: Details) => {
    add('entry', titles.filter(Boolean).join(' — '));
    add('dates', formatDates(dates, language));
    for (const paragraph of details.paragraphs ?? []) add('paragraph', paragraph);
    for (const bullet of details.bullets ?? []) add('bullet', bullet);
  };
  const addLines = (lines: readonly string[]) => {
    for (const line of lines) add(isBullet(line) ? 'bullet' : 'paragraph', stripBullet(line), true);
  };
  /** Writes the title only when something comes under it. */
  const addSection = (title: string, addContent: () => void) => {
    blocks.push({ kind: 'section', text: title });
    const before = blocks.length;
    addContent();
    if (blocks.length === before) blocks.pop();
  };

  add('name', basics.name);
  add('headline', basics.label, true);
  const { city, region } = basics.location ?? {};
  add(
    'contact',
    joinContact([[city, region].filter(Boolean).join(', '), basics.phone, basics.email]),
  );
  add('contact', joinContact([...basics.profiles.map(({ url }) => url), basics.url].map(showUrl)));

  const content: Readonly<Record<(typeof SECTION_ORDER)[number], () => void>> = {
    summary: () => {
      for (const paragraph of basics.summary?.split('\n') ?? []) add('paragraph', paragraph);
    },
    work: () => {
      for (const job of resume.work) {
        addEntry([job.position, job.name, job.location], job, {
          paragraphs: job.summary?.split('\n'),
          bullets: job.highlights,
        });
      }
    },
    education: () => {
      for (const course of resume.education) {
        const degree = course.degree ?? [course.studyType, course.area].filter(Boolean).join(', ');
        addEntry([degree, course.institution], course, { bullets: course.courses });
      }
    },
    skills: () => {
      for (const line of skillLines(resume.skills)) add('paragraph', line);
    },
    languages: () => {
      for (const { language: name, fluency } of resume.languages) {
        // A level with a comma, unless in parentheses, would read as two languages.
        const level =
          fluency && /,(?![^(]*\))/.test(fluency) ? ` (${fluency})` : fluency && ` — ${fluency}`;
        add('paragraph', `${name}${level ?? ''}`);
      }
    },
    certificates: () => {
      for (const { name, issuer, date } of resume.certificates) {
        const when = date && formatDate(date, language);
        add('paragraph', [name, issuer, when].filter(Boolean).join(' — '));
      }
    },
    projects: () => {
      for (const project of resume.projects) {
        addEntry([project.name, project.description], project, { bullets: project.highlights });
      }
    },
  };

  const isLeftOf = (kind: SectionKind) => (block: UnclassifiedBlock) =>
    block.heading !== undefined && headingKind(block.heading) === kind;
  for (const kind of SECTION_ORDER) {
    addSection(sectionTitle(kind, language), () => {
      content[kind]();
      for (const block of unclassified.filter(isLeftOf(kind))) addLines(block.lines);
    });
  }
  // What is left keeps its own title; blocks with the same one are one section, the untitled last.
  const placed = new Set(SECTION_ORDER.flatMap((kind) => unclassified.filter(isLeftOf(kind))));
  const lastTitle = OTHER_TEXT_TITLE[language];
  const others = unclassified
    .filter((block) => !placed.has(block))
    .map(({ heading, lines }) => ({
      lines,
      title: heading ? translateOtherHeading(cleanText(heading), language) : lastTitle,
    }));
  const titles = new Set(others.map(({ title }) => title));
  for (const title of [...[...titles].filter((title) => title !== lastTitle), lastTitle]) {
    addSection(title, () => {
      for (const block of others) if (block.title === title) addLines(block.lines);
    });
  }

  const title = cleanText(basics.name ?? '');
  return {
    document: { language, pageSize, ...(title && { title }), blocks },
    removed: personalData.removed,
  };
}

interface Details {
  readonly paragraphs?: readonly string[] | undefined;
  readonly bullets?: readonly string[] | undefined;
}

/**
 * Text that any document can hold: accents in one piece (a PDF from a Mac has "e" + "´"), letters
 * instead of ligatures (a search for "filtro" misses one written with "ﬁ"), no control characters,
 * which make a Word file that does not open, and no icons of a private font.
 */
export function cleanText(value: string): string {
  return value
    .normalize('NFC')
    .replace(/[\ufb00-\ufb06]/g, (ligature) => ligature.normalize('NFKC'))
    .replace(/\u00ad/g, '')
    .replace(/[\p{Cc}\p{Cs}\p{Co}\ufffe\uffff]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function joinContact(pieces: readonly (string | undefined)[]): string {
  return pieces.filter(Boolean).join(' | ');
}

/** "https://linkedin.com/in/jo%C3%A3o" → "linkedin.com/in/joão", as people write it. */
function showUrl(url: string | undefined): string | undefined {
  const short = url?.replace(/^https?:\/\//, '').replace(/\/$/, '');
  if (!short) return undefined;
  try {
    return decodeURI(short);
  } catch {
    return short;
  }
}

/** "Ferramentas: BigQuery, Looker" on its own line; loose skills together, separated by commas. */
function skillLines(skills: ParsedResume['resume']['skills']): string[] {
  const lines: string[] = [];
  let loose: string[] = [];
  const flush = () => {
    if (loose.length > 0) lines.push(loose.join(', '));
    loose = [];
  };
  for (const { name, keywords } of skills) {
    if (keywords.length === 0) {
      loose.push(name);
    } else {
      flush();
      lines.push(`${name}: ${keywords.join(', ')}`);
    }
  }
  flush();
  return lines;
}

export interface Dates {
  readonly startDate?: IsoDate | undefined;
  readonly endDate?: IsoDate | undefined;
}
type Language = ResumeDocument['language'];

const CURRENT: Readonly<Record<Language, string>> = { 'pt-BR': 'atual', 'en-US': 'Present' };
const US_MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

/** "03/2021 – atual", "Mar 2021 – Present". A lone end date is when it ended: "2017". */
export function formatDates({ startDate, endDate }: Dates, language: Language): string {
  const end = endDate && formatDate(endDate, language);
  if (!startDate) return end ?? '';
  return `${formatDate(startDate, language)} – ${end ?? CURRENT[language]}`;
}

/** One way of writing dates per format, so an ATS never sees two. Resumes have no day to show. */
function formatDate(date: IsoDate, language: Language): string {
  const [year = '', month] = date.split('-');
  if (month === undefined) return year;
  return language === 'pt-BR'
    ? `${month}/${year}`
    : `${US_MONTHS[Number(month) - 1] ?? month} ${year}`;
}
