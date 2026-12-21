import { findContact, headerPieces, isContactPiece } from './contact';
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
import { findDateRange } from './dates';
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
    : rawSections.map((section) => ({ ...section, lines: joinWrappedLines(section.lines) }));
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
      case 'skills':
        skills.push(...readSkills(section.lines));
        break;
      case 'languages':
        languages.push(...readLanguages(section.lines));
        break;
      case 'projects':
        projects.push(...readProjects(section.lines));
        break;
      case 'certificates':
        certificates.push(...section.lines.map(toCertificate));
        break;
      case 'other':
        keep(unclassified, section);
        break;
    }
  }

  const resume = resumeSchema.parse({
    basics: { ...basics, ...(summary.length > 0 && { summary: summary.join(' ') }) },
    work,
    education,
    skills: dedupeSkills(skills),
    languages,
    projects,
    certificates,
  });
  return { resume, unclassified };
}

function keep(unclassified: UnclassifiedBlock[], section: Section): void {
  if (section.lines.length > 0) {
    unclassified.push({ heading: section.heading, lines: section.lines });
  }
}

/** Name, headline and contact from the lines above the first section. */
function readHeader(lines: readonly string[]): { basics: Basics; leftover: string[] } {
  const contact = findContact(lines);
  const leftover: string[] = [];
  let name: string | undefined;
  let label: string | undefined;

  for (const line of lines) {
    const pieces = headerPieces(line).filter((piece) => !isContactPiece(piece));
    const text = pieces.join(' · ');
    if (text === '') continue;
    if (name === undefined && looksLikeName(text)) {
      name = text;
    } else if (label === undefined && name !== undefined && text.length <= 80) {
      label = text;
    } else {
      leftover.push(line);
    }
  }

  // A malformed address or link is left out of the model rather than failing the whole read.
  const email = basicsSchema.shape.email.safeParse(contact.email).data;
  const url = basicsSchema.shape.url.safeParse(contact.url).data;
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
    ...(entry.prose.length > 0 && { summary: entry.prose.join(' ') }),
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
  const degree = titles.find((title) => title !== institution);
  // The degree keeps the resume's own wording ("Bacharelado", "B.S."), as JSON Resume expects.
  // fold() keeps one character per letter of a trimmed line, so lengths carry over to the original.
  const prefix = degree ? DEGREE_PREFIX.exec(fold(degree)) : null;
  const studyType = degree && prefix?.[1] ? degree.slice(0, prefix[1].length) : undefined;
  const area = degree && prefix ? degree.slice(prefix[0].length).trim() : degree;
  return {
    ...(institution && { institution }),
    ...(area && { area }),
    ...(studyType && { studyType }),
    ...(entry.dates?.startDate && { startDate: entry.dates.startDate }),
    ...(entry.dates?.endDate && { endDate: entry.dates.endDate }),
  };
}

/**
 * "Linguagens: Python, SQL, R" → { name: "Linguagens", keywords: [...] }.
 * "Power BI, Excel avançado" → one skill per item.
 */
function readSkills(lines: readonly string[]): Skill[] {
  return lines.flatMap((line): Skill[] => {
    const text = stripBullet(line);
    const labeled = /^([^:]{2,40}):\s*(.+)$/u.exec(text);
    if (labeled?.[1] && labeled[2]) {
      const keywords = splitList(labeled[2]);
      return keywords.length > 0 ? [{ name: labeled[1].trim(), keywords }] : [];
    }
    return splitList(text).map((name) => ({ name, keywords: [] }));
  });
}

function splitList(text: string): string[] {
  return text
    .split(/\s*[,;•·|]\s*|\s+[–—-]\s+/u)
    .map(trimSeparators)
    .filter((item) => item !== '' && item.length <= 60);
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
function readLanguages(lines: readonly string[]): Language[] {
  return lines
    .flatMap((line) => stripBullet(line).split(/\s*[,;•·|]\s*/u))
    .map((item) => /^([^:(–—-]+?)\s*(?:[:(–—-]\s*([^)]+?)\)?)?$/u.exec(item.trim()))
    .flatMap((match): Language[] => {
      const language = match?.[1]?.trim();
      if (!language) return [];
      const fluency = match?.[2]?.trim();
      return [{ language, ...(fluency && { fluency }) }];
    });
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
    const [name, ...rest] = splitTitle(stripBullet(line));
    if (!name) continue;
    const dates = findDateRange(rest.join(' '))?.range;
    const description = rest.filter((piece) => findDateRange(piece) === undefined).join(' — ');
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

/** "AWS Cloud Practitioner — Amazon, 2023" → name, issuer and date. */
function toCertificate(line: string): Certificate {
  const match = findDateRange(stripBullet(line));
  const text = match ? match.rest : stripBullet(line);
  const [name = text, ...issuer] = splitTitle(text);
  const date = match?.range.endDate ?? match?.range.startDate;
  return {
    name,
    ...(issuer.length > 0 && { issuer: issuer.join(', ') }),
    ...(date && { date }),
  };
}
