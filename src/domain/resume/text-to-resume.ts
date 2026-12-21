import {
  contactLeftover,
  findContact,
  headerPieces,
  isCityRegion,
  isContactPiece,
} from './contact';
import { groupEntries, splitFields, splitTitle, type RawEntry } from './entries';
import {
  basicsSchema,
  resumeSchema,
  type Basics,
  type Certificate,
  type Education,
  type Language,
  type ParsedResume,
  type Project,
  type Skill,
  type UnclassifiedBlock,
  type Work,
} from './resume';
import { splitSections, type Section } from './sections';
import { findDateRange, findDates, type DateRange } from './dates';
import { fold, isBullet, stripBullet, trimSeparators } from './text';
import { joinWrappedLines } from './wrapped-lines';

export interface TextOptions {
  /** Each line is a whole paragraph (Word), not a line of the page (PDF) that may continue below. */
  readonly wholeParagraphs?: boolean;
}

/**
 * Turns the plain text of a resume (one string per line) into JSON Resume.
 * Pure: no I/O. Whatever cannot be classified is returned in `unclassified`, never dropped.
 */
export function textToResume(
  lines: readonly string[],
  { wholeParagraphs = false }: TextOptions = {},
): ParsedResume {
  const { header, sections: rawSections } = splitSections(lines);
  const sections = wholeParagraphs
    ? rawSections
    : rawSections.map((section) => ({ ...section, lines: unwrap(section) }));
  const unclassified: UnclassifiedBlock[] = [];

  const { basics, leftover } = readHeader(header);
  if (leftover.length > 0) unclassified.push({ lines: leftover });

  const work: Work[] = [];
  const education: Education[] = [];
  const skills: Skill[] = [];
  const languages: Language[] = [];
  const projects: Project[] = [];
  const certificates: Certificate[] = [];
  const summary: string[] = [];
  const leave = (section: Section, left: readonly string[]) => {
    if (left.length > 0) unclassified.push({ heading: section.heading, lines: left });
  };

  for (const section of sections) {
    switch (section.kind) {
      case 'summary':
        summary.push(...section.lines.map(stripBullet));
        break;
      case 'work':
        work.push(...groupEntries(section.lines).map(toWork));
        break;
      case 'education':
        education.push(...groupEntries(section.lines, splitFields).map(toEducation));
        break;
      case 'skills': {
        const read = readSkills(section.lines);
        skills.push(...read.items);
        leave(section, read.left);
        break;
      }
      case 'languages': {
        const read = readLanguages(section.lines);
        languages.push(...read.items);
        leave(section, read.left);
        break;
      }
      case 'projects':
        projects.push(...readProjects(section.lines));
        break;
      case 'certificates': {
        const read = readCertificates(section.lines);
        certificates.push(...read.items);
        leave(section, read.left);
        break;
      }
      case 'other':
        leave(section, section.lines);
        break;
    }
  }

  const resume = resumeSchema.parse({
    basics: { ...basics, ...(summary.length > 0 && { summary: summary.join('\n') }) },
    work,
    education,
    skills: dedupeSkills(skills),
    languages,
    projects,
    certificates,
  });
  return { resume, unclassified };
}

function unwrap({ kind, lines }: Section): string[] {
  return joinWrappedLines(lines, { prose: kind === 'summary' || kind === 'work' });
}

/** What was read from a section and the lines, or pieces of lines, that did not fit. */
interface SectionRead<Item> {
  readonly items: readonly Item[];
  readonly left: readonly string[];
}

/** Name, headline and contact from the lines above the first section. */
function readHeader(lines: readonly string[]): { basics: Basics; leftover: string[] } {
  const contact = findContact(lines);
  const leftover: string[] = [];
  let name: string | undefined;
  let label: string | undefined;

  for (const line of lines) {
    const pieces = headerPieces(line);
    const besideContact = pieces
      .filter(isContactPiece)
      .map((piece) => contactLeftover(piece, contact))
      .filter((piece) => piece !== '');
    leftover.push(...besideContact);
    const text = pieces.filter((piece) => !isContactPiece(piece)).join(' · ');
    if (text === '') continue;
    if (name === undefined && looksLikeName(text)) {
      name = text;
    } else if (label === undefined && name !== undefined && text.length <= 80) {
      label = text;
    } else {
      leftover.push(text);
    }
  }

  // A malformed address or link is left out of the model rather than failing the whole read.
  const email = basicsSchema.shape.email.safeParse(contact.email).data;
  const url = basicsSchema.shape.url.safeParse(contact.url).data;
  if (contact.email && !email) leftover.push(contact.email);
  if (contact.url && !url) leftover.push(contact.url);
  const basics: Basics = {
    ...(name && { name }),
    ...(label && { label }),
    ...(email && { email }),
    ...(contact.phone && { phone: contact.phone }),
    ...(url && { url }),
    ...(contact.location && { location: contact.location }),
    profiles: [...contact.profiles],
  };
  return { basics, leftover };
}

/** Two to six words, letters only, each starting with a capital or a particle ("da", "de"). */
function looksLikeName(text: string): boolean {
  const words = text.split(/\s+/);
  return (
    words.length >= 2 &&
    words.length <= 6 &&
    words.every((word) => /^(?:\p{Lu}[\p{L}'’.-]*|d[aeo]s?|e|van|von|del|la)$/u.test(word))
  );
}

function toWork(entry: RawEntry): Work {
  const [position, name, ...rest] = entry.titles;
  return {
    ...(position && { position }),
    ...(name && { name }),
    ...(rest.length > 0 && { location: rest.join(', ') }),
    ...(entry.dates?.startDate && { startDate: entry.dates.startDate }),
    ...(entry.dates?.endDate && { endDate: entry.dates.endDate }),
    ...(entry.prose.length > 0 && { summary: entry.prose.join('\n') }),
    highlights: [...entry.highlights],
  };
}

const INSTITUTION =
  /\b(?:universidade|faculdade|centro universitario|instituto|escola|fatec|senai|senac|university|college|institute|school|academy|polytechnic)\b/;

/**
 * "Bacharelado em Estatística", "B.S. in Computer Science", "MBA em Gestão": the degree before the
 * field of study. Matched on folded text (lowercase, no accents).
 */
const DEGREE_PREFIX =
  /^((?:bacharelado|licenciatura|tecnologo|tecnico|graduacao|pos-graduacao|especializacao|mestrado|doutorado|mba|bachelor(?:'s)?(?: of (?:science|arts))?|master(?:'s)?(?: of (?:science|arts))?|b\.?s\.?|b\.?a\.?|m\.?s\.?|bsc|msc|ph\.?d\.?))\s+(?:em|in|de|of)\s+/;

function toEducation(entry: RawEntry): Education {
  const titles = [...entry.titles, ...entry.prose, ...entry.highlights];
  const institution =
    titles.find((title) => INSTITUTION.test(fold(title))) ??
    (titles.length > 1 ? titles[1] : undefined);
  const degree =
    titles.find((title) => DEGREE_PREFIX.test(fold(title))) ??
    titles.find((title) => title !== institution && !isCityRegion(title));
  // The degree keeps the resume's own wording ("Bacharelado", "B.S."), as JSON Resume expects.
  // fold() keeps one character per letter of a trimmed line, so lengths carry over to the original.
  const prefix = degree ? DEGREE_PREFIX.exec(fold(degree)) : null;
  const studyType = degree && prefix?.[1] ? degree.slice(0, prefix[1].length) : undefined;
  const area = degree && prefix ? degree.slice(prefix[0].length).trim() : degree;
  const isRest = (text: string) => text !== institution && text !== degree;
  // The rest of the title is one detail ("Austin, TX"); each line below it is another.
  const courses = [
    entry.titles.filter(isRest).join(', '),
    ...[...entry.prose, ...entry.highlights].filter(isRest),
  ].filter((text) => text !== '');
  return {
    ...(institution && { institution }),
    ...(area && { area }),
    ...(studyType && { studyType, degree }),
    ...(entry.dates?.startDate && { startDate: entry.dates.startDate }),
    ...(entry.dates?.endDate && { endDate: entry.dates.endDate }),
    ...(courses.length > 0 && { courses }),
  };
}

/** Longer than this, an item of a skill list is a sentence: kept, but not counted as a skill. */
const MAX_SKILL_LENGTH = 60;

/** "Languages: Go, Python; Tools: Terraform" has two groups on one line. */
const BETWEEN_GROUPS = /;\s*(?=[^:;,]{2,40}:\s)/u;

/**
 * "Linguagens: Python, SQL, R" → { name: "Linguagens", keywords: [...] }.
 * "Power BI, Excel avançado" → one skill per item.
 */
function readSkills(lines: readonly string[]): SectionRead<Skill> {
  const items: Skill[] = [];
  const left: string[] = [];
  for (const text of lines.flatMap((line) => stripBullet(line).split(BETWEEN_GROUPS))) {
    const [, label, list = text] = /^([^:]{2,40}):\s*(.+)$/u.exec(text) ?? [];
    const pieces = splitList(list);
    const names = pieces.filter((piece) => piece.length <= MAX_SKILL_LENGTH);
    if (label === undefined) {
      items.push(...names.map((name) => ({ name, keywords: [] })));
      left.push(...pieces.filter((piece) => piece.length > MAX_SKILL_LENGTH));
    } else if (names.length > 0 && names.length === pieces.length) {
      items.push({ name: label.trim(), keywords: names });
    } else {
      left.push(text);
    }
  }
  return { items, left };
}

/** A comma inside parentheses does not split: "Excel (macros, VBA)" is one item. */
function splitList(text: string): string[] {
  return text
    .split(/\s*[,;•·|]\s*(?![^(]*\))|\s+[–—-]\s+/u)
    .map(trimSeparators)
    .filter((item) => item !== '');
}

/** Same skill written twice ("SQL" and "sql") is kept once, the first spelling wins. */
function dedupeSkills(skills: readonly Skill[]): Skill[] {
  const seen = new Set<string>();
  return skills.filter((skill) => {
    if (skill.keywords.length > 0) return true;
    const key = fold(skill.name);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** "Inglês — avançado", "English (Fluent)", "Espanhol: intermediário". */
function readLanguages(lines: readonly string[]): SectionRead<Language> {
  const items: Language[] = [];
  const left: string[] = [];
  const pieces = lines.flatMap((line) => stripBullet(line).split(/\s*[,;•·|]\s*(?![^(]*\))/u));
  for (const item of pieces) {
    const match = /^([^:(–—-]+)(?:\(([^()]+)\)?|[:–—-](.+))?$/u.exec(item.trim());
    const language = match?.[1]?.trim();
    const fluency = trimSeparators(match?.[2] ?? match?.[3] ?? '');
    if (language) items.push({ language, ...(fluency && { fluency }) });
    else if (item.trim() !== '') left.push(item.trim());
  }
  return { items, left };
}

/**
 * A line opens a project ("Painel de vendas — dashboard em Power BI"); bullets under a plain line
 * are its highlights. A list made only of bullets is one project per bullet.
 */
function readProjects(lines: readonly string[]): Project[] {
  const projects: { project: Project; fromBullet: boolean }[] = [];
  for (const line of lines) {
    const current = projects.at(-1);
    if (current && !current.fromBullet && isBullet(line)) {
      current.project.highlights.push(stripBullet(line));
      continue;
    }
    const { text, dates } = cutEndDate(stripBullet(line));
    if (text === '' && dates && current && !current.project.startDate && !current.project.endDate) {
      // The dates of the project, on the line below its name.
      if (dates.startDate) current.project.startDate = dates.startDate;
      if (dates.endDate) current.project.endDate = dates.endDate;
      continue;
    }
    const [name, ...rest] = splitTitle(text || stripBullet(line));
    if (!name) continue;
    const description = rest.join(' — ');
    projects.push({
      fromBullet: isBullet(line),
      project: {
        name,
        ...(description && { description }),
        ...(dates?.startDate && { startDate: dates.startDate }),
        ...(dates?.endDate && { endDate: dates.endDate }),
        highlights: [],
      },
    });
  }
  return projects.map(({ project }) => project);
}

/**
 * The dates that close a line ("Painel de vendas — 2021 – 2022", "Ledger Lite (2023)") and the text
 * before them. A year in the middle is part of the text: "Análise do Censo 2022 em Python".
 */
function cutEndDate(line: string): { readonly text: string; readonly dates?: DateRange } {
  const written = findDates(line)?.text;
  const range = findDateRange(line)?.range;
  const end = line.replace(/[)\s.]+$/, '').length;
  const start = written ? line.lastIndexOf(written) : -1;
  return written && range && start + written.length === end
    ? { text: trimSeparators(line.slice(0, start)), dates: range }
    : { text: line };
}

/** "AWS Cloud Practitioner — Amazon, 2023" → name, issuer and date. The date may come below. */
function readCertificates(lines: readonly string[]): SectionRead<Certificate> {
  const items: Certificate[] = [];
  const left: string[] = [];
  for (const line of lines) {
    const { text, dates } = cutEndDate(stripBullet(line));
    const date = dates?.endDate;
    const [name, ...issuer] = splitTitle(text);
    const above = items.at(-1);
    // A certificate has one date, so a course with a start and an end stays as it was written.
    if (dates?.startDate || (!name && (!above || above.date || !date))) {
      left.push(stripBullet(line));
    } else if (name) {
      items.push({
        name,
        ...(issuer.length > 0 && { issuer: issuer.join(', ') }),
        ...(date && { date }),
      });
    } else if (above && date) {
      above.date = date;
    }
  }
  return { items, left };
}
