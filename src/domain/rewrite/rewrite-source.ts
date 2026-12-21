import { createPersonalDataFilter } from '../export/personal-data';
import { removeContactDetails } from '../resume/contact';
import type { ParsedResume } from '../resume/resume';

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
 * The resume as the AI sees it: no name, e-mail, phone, link, city, tax or national ID, birth date,
 * age or marital status. Only the summary and the bullets of each job may be rewritten; the rest is
 * context, the facts a new summary may use.
 */
export interface RewriteSource {
  readonly headline?: string;
  readonly summary: RewriteItem;
  readonly experiences: readonly RewriteExperience[];
  readonly context: readonly string[];
}

export const SUMMARY_ID = 'summary';

const bulletId = (job: number, bullet: number) => `w${String(job)}.${String(bullet)}`;

/** Builds what is sent to the AI. Pure: the same resume always gives the same source. */
export function buildRewriteSource({ resume, unclassified }: ParsedResume): RewriteSource {
  const { basics } = resume;
  // The strictest rules of both formats: personal data never goes to the AI, in any format.
  const personalData = createPersonalDataFilter('US');
  const names = nameVariants(basics.name);
  const clean = (text: string | undefined, loose = false): string => {
    if (!text) return '';
    let rest = removeContactDetails(personalData.strip(text, { loose }));
    for (const name of names) rest = rest.replace(name, ' ');
    return rest.replace(/\s{2,}/g, ' ').trim();
  };
  const lines = (...texts: (string | undefined)[]) =>
    texts.map((text) => clean(text, true)).filter((text) => text !== '');

  const experiences = resume.work.map((job, jobIndex) => ({
    title: [job.position, job.name, dateRange(job.startDate, job.endDate)]
      .map((part) => clean(part))
      .filter(Boolean)
      .join(' · '),
    bullets: job.highlights
      .map((text, index) => ({ id: bulletId(jobIndex, index), text: clean(text) }))
      .filter((item) => item.text !== ''),
  }));

  const headline = clean(basics.label, true);
  return {
    ...(headline && { headline }),
    summary: { id: SUMMARY_ID, text: clean(basics.summary) },
    experiences,
    context: [
      ...resume.work.flatMap((job) => lines(job.summary)),
      ...resume.education.flatMap((course) =>
        lines(
          [course.degree ?? [course.studyType, course.area].filter(Boolean).join(', ')]
            .concat(course.institution ?? [], dateRange(course.startDate, course.endDate) ?? [])
            .join(' · '),
          ...(course.courses ?? []),
        ),
      ),
      ...lines(
        ...resume.skills.map((skill) => [skill.name, skill.keywords.join(', ')].join(': ')),
        ...resume.languages.map((language) =>
          [language.language, language.fluency].filter(Boolean).join(' — '),
        ),
        ...resume.certificates.map((certificate) =>
          [certificate.name, certificate.issuer, certificate.date].filter(Boolean).join(' — '),
        ),
      ),
      ...resume.projects.flatMap((project) =>
        lines(project.name, project.description, ...project.highlights),
      ),
      ...unclassified.flatMap((block) => lines(block.heading, ...block.lines)),
    ],
  };
}

/** Every text of the source, in reading order: what a new sentence may draw its facts from. */
export function sourceTexts(source: RewriteSource): string[] {
  return [
    ...(source.headline ? [source.headline] : []),
    source.summary.text,
    ...source.experiences.flatMap((job) => [job.title, ...job.bullets.map((item) => item.text)]),
    ...source.context,
  ].filter((text) => text !== '');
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

/** For each bullet, the job it belongs to, as the screen shows it: "Analista de BI · Mercado". */
export function bulletPlaces({ resume }: ParsedResume): ReadonlyMap<string, string> {
  return new Map(
    resume.work.flatMap((job, jobIndex) =>
      job.highlights.map((_, index) => [
        bulletId(jobIndex, index),
        [job.position, job.name].filter(Boolean).join(' · '),
      ]),
    ),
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
 * The person's name, word by word, as a name is written (capitalized or in capitals), so "Fulana de
 * Tal" goes even when the resume's name is "Fulana Maria de Tal". The same word in lowercase stays
 * ("tal"); a company that shares a word with the person's name loses it, a price paid on purpose.
 */
function nameVariants(name: string | undefined): RegExp[] {
  const words = (name ?? '')
    .split(/[\s.,]+/u)
    .filter((word) => word.length >= 2 && !NAME_PARTICLES.has(word.toLowerCase()));
  return [...new Set(words)].map((word) => {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(
      `(?<![\\p{L}\\d])(?:${escaped}|${escaped.toUpperCase()})(?![\\p{L}\\d])`,
      'gu',
    );
  });
}
