import { createPersonalDataFilter } from '../export/personal-data';
import { formatDates } from '../export/resume-document';
import { resumeToLines } from '../matching/resume-lines';
import type { ParsedResume } from '../resume/resume';
import { rulesFor, type ResumeFormat } from '../resume/resume-format';
import { scrubOutgoingText } from './outgoing-text';

/** A sentence the AI may rewrite, with the id its answer must give back. */
export interface RewriteItem {
  readonly id: string;
  readonly text: string;
}

export interface RewriteExperience {
  /** Position, company and dates: "Analista de BI · Mercado Exemplo · 2021-03 – present". */
  readonly title: string;
  readonly bullets: readonly RewriteItem[];
}

/**
 * The resume as the AI sees it, built from a list of allowed fields: the summary, each job's
 * position, company, dates and bullets, each course and the skills. Never the header, the headline
 * or text the reader could not place, where the name and the contact details live. Every text then
 * goes through `scrubOutgoingText`, and the person's name, word by word, is taken out.
 */
export interface RewriteSource {
  readonly summary: RewriteItem;
  readonly experiences: readonly RewriteExperience[];
  readonly education: readonly string[];
  readonly skills: readonly string[];
}

export const SUMMARY_ID = 'summary';

const bulletId = (job: number, bullet: number) => `w${String(job)}.${String(bullet)}`;

/** Builds what is sent to the AI. Pure: the same resume always gives the same source. */
export function buildRewriteSource(parsed: ParsedResume): RewriteSource {
  const { resume } = parsed;
  const { basics } = resume;
  // The strictest rules of both formats: personal data never goes to the AI, in any format.
  const personalData = createPersonalDataFilter('US');
  const names = nameVariants(nameWords(parsed));
  const clean = (text: string | undefined): string => {
    if (!text) return '';
    let rest = scrubOutgoingText(personalData.strip(text, { loose: false }));
    for (const name of names) rest = rest.replace(name, ' ');
    return rest.replace(/\s{2,}/g, ' ').trim();
  };
  const joined = (...parts: (string | undefined)[]) => clean(parts.filter(Boolean).join(' · '));

  return {
    summary: { id: SUMMARY_ID, text: clean(basics.summary) },
    experiences: resume.work.map((job, jobIndex) => ({
      title: joined(job.position, job.name, dateRange(job.startDate, job.endDate)),
      bullets: job.highlights
        .map((text, index) => ({ id: bulletId(jobIndex, index), text: clean(text) }))
        .filter((item) => item.text !== ''),
    })),
    education: resume.education
      .map((course) =>
        joined(
          course.degree ?? [course.studyType, course.area].filter(Boolean).join(', '),
          course.institution,
          dateRange(course.startDate, course.endDate),
        ),
      )
      .filter(Boolean),
    skills: resume.skills
      .map((skill) =>
        clean(
          skill.keywords.length > 0 ? `${skill.name}: ${skill.keywords.join(', ')}` : skill.name,
        ),
      )
      .filter(Boolean),
  };
}

/**
 * Every line of the resume as it was read, contact details included, plus the dates of each job,
 * course, project and certificate, so "desde 2019" is not new when a job began in 03/2019: what a
 * new sentence is checked against. It never leaves the browser.
 */
export function resumeFacts(parsed: ParsedResume): string[] {
  const { work, education, projects, certificates } = parsed.resume;
  const dates = [
    ...[...work, ...education, ...projects].flatMap((block) => [block.startDate, block.endDate]),
    ...certificates.map((certificate) => certificate.date),
  ].filter((date): date is string => date !== undefined);
  return [...resumeToLines(parsed).map((line) => line.text), ...dates];
}

/** Each rewritable sentence by its id. */
export function itemsById(source: RewriteSource): ReadonlyMap<string, RewriteItem> {
  return new Map(
    [source.summary, ...source.experiences.flatMap((job) => job.bullets)].map((item) => [
      item.id,
      item,
    ]),
  );
}

/** The sentences the AI may rewrite, by id, exactly as the resume has them: what is replaced. */
export function originalSentences({ resume }: ParsedResume): ReadonlyMap<string, string> {
  const sentences = new Map<string, string>();
  if (resume.basics.summary) sentences.set(SUMMARY_ID, resume.basics.summary);
  resume.work.forEach((job, jobIndex) => {
    job.highlights.forEach((text, index) => sentences.set(bulletId(jobIndex, index), text));
  });
  return sentences;
}

/**
 * For each bullet, the job it belongs to, as the screen shows it, with the dates in the format's
 * own way: "Analista de BI · Mercado Exemplo · 03/2021 – atual".
 */
export function bulletPlaces(
  { resume }: ParsedResume,
  format: ResumeFormat,
): ReadonlyMap<string, string> {
  const language = rulesFor(format).headingLanguage;
  return new Map(
    resume.work.flatMap((job, jobIndex) => {
      const place = [job.position, job.name, formatDates(job, language)]
        .filter(Boolean)
        .join(' · ');
      return job.highlights.map((_, index) => [bulletId(jobIndex, index), place] as const);
    }),
  );
}

/**
 * The resume with the accepted sentences in place of the old ones (by id). The rest is untouched,
 * so the download keeps the name and the contact the AI never saw.
 */
export function applyRewrite(
  parsed: ParsedResume,
  accepted: ReadonlyMap<string, string>,
): ParsedResume {
  if (accepted.size === 0) return parsed;
  const { resume } = parsed;
  const summary = accepted.get(SUMMARY_ID) ?? resume.basics.summary;
  return {
    ...parsed,
    resume: {
      ...resume,
      basics: { ...resume.basics, ...(summary !== undefined && { summary }) },
      work: resume.work.map((job, jobIndex) => ({
        ...job,
        highlights: job.highlights.map(
          (text, index) => accepted.get(bulletId(jobIndex, index)) ?? text,
        ),
      })),
    },
  };
}

function dateRange(start: string | undefined, end: string | undefined): string | undefined {
  if (!start && !end) return undefined;
  return `${start ?? '?'} – ${end ?? 'present'}`;
}

/** Words of a name that are not the person's: "Fulana de Tal". */
const NAME_PARTICLES = new Set([
  'da',
  'das',
  'de',
  'del',
  'di',
  'do',
  'dos',
  'du',
  'e',
  'van',
  'von',
]);

/**
 * The words of the person's name. When the reader did not find the name, they come from the first
 * line of the header, before " - ", "|" or "–" ("Ana Souza - Analista de BI"), and from the e-mail
 * before the "@" ("ana.souza@…"): both lists are cut.
 */
function nameWords({ resume, unclassified }: ParsedResume): string[] {
  const { name, email } = resume.basics;
  const header = unclassified
    .find((block) => block.heading === undefined)
    ?.lines.find((line) => line.trim() !== '');
  const fromHeader = name ?? header?.split(/\s[-–]\s|\|/u)[0] ?? '';
  const fromEmail = (email?.split('@')[0] ?? '')
    .split(/[._+\d-]+/u)
    .filter((part) => part.length >= 3)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase());
  return [...fromHeader.split(/[\s.,]+/u), ...fromEmail].filter(
    (word) => word.length >= 2 && !NAME_PARTICLES.has(word.toLowerCase()),
  );
}

/**
 * The person's name, word by word, as a name is written (capitalized or in capitals), so "Fulana de
 * Tal" goes even when the resume's name is "Fulana Maria de Tal". The same word in lowercase stays
 * ("tal"); a company that shares a word with the person's name loses it, a price paid on purpose.
 */
function nameVariants(words: readonly string[]): RegExp[] {
  return [...new Set(words)].map((word) => {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(
      `(?<![\\p{L}\\d])(?:${escaped}|${escaped.toUpperCase()})(?![\\p{L}\\d])`,
      'gu',
    );
  });
}
