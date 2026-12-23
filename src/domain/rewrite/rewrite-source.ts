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

/**
 * Builds what is sent to the AI. Pure: the same resume always gives the same source. The name cut
 * out is the one the reader found or, when it found none, the one the person confirmed
 * (`confirmedName`): a guess could cut a job title ("Analista") from the whole resume.
 */
export function buildRewriteSource(parsed: ParsedResume, confirmedName?: string): RewriteSource {
  const { resume } = parsed;
  const { basics } = resume;
  // The strictest rules of both formats: personal data never goes to the AI, in any format.
  const personalData = createPersonalDataFilter('US');
  // Both, when there are both: a confirmed name never replaces the one the reader found.
  const names = new Set(
    [...nameWords(basics.name ?? ''), ...nameWords(confirmedName ?? '')]
      .map(foldWord)
      .filter((word) => !TITLE_WORDS.has(word)),
  );
  const clean = (text: string | undefined): string => {
    if (!text) return '';
    const rest = removeName(scrubOutgoingText(personalData.strip(text, { loose: false })), names);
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

/** "Currículo Vitae · Ana Souza": a title, not a name. */
const RESUME_TITLE = /^(?:curr[ií]culo|curriculum|resume|résumé|cv)(?:\s+vitae)?$/iu;
/** A read "name" with one of these words in it is a title: "Currículo de Ana Souza". */
const TITLE_WORD = /(?<![\p{L}\p{M}])(?:curriculo|curriculum|resume|cv)(?![\p{L}\p{M}])/u;

/** Words of a title, never cut as a name even when the reader took the title for one. */
const TITLE_WORDS = new Set(['curriculo', 'curriculum', 'resume', 'cv', 'vitae']);

/** The name the reader found, unless it is or has a title word such as "Currículo". */
function readName({ resume }: ParsedResume): string | undefined {
  const { name } = resume.basics;
  return name && !TITLE_WORD.test(foldWord(name)) ? name : undefined;
}

/** True when the reader found no name: the person must confirm one before anything is sent. */
export function needsConfirmedName(parsed: ParsedResume): boolean {
  return readName(parsed) === undefined;
}

/** True when a typed name has a word to cut: "de" or "." alone do not confirm anything. */
export function isUsableName(name: string | undefined): boolean {
  return nameWords(name ?? '').length > 0;
}

/**
 * A guess at the name, to fill in the field the person confirms, never to cut on its own: the first
 * piece of the header's first line, split where the reader joins pieces (" · ") or the resume did
 * (" - ", "–", "|"), skipping a title such as "Currículo Vitae". Empty when there is no header.
 */
export function guessName({ unclassified }: ParsedResume): string {
  const header = unclassified
    .find((block) => block.heading === undefined)
    ?.lines.find((line) => line.trim() !== '');
  const pieces = (header ?? '')
    .split(/\s[·\-–]\s|\|/u)
    .map((piece) => piece.trim())
    .filter((piece) => piece !== '' && !RESUME_TITLE.test(piece));
  return pieces[0] ?? '';
}

/** The words of a name, split as `removeName` reads text: "Souza-Lima" is "Souza" and "Lima". */
function nameWords(name: string): string[] {
  return (name.match(NAME_WORD) ?? []).filter(
    (word) => word.length >= 2 && !NAME_PARTICLES.has(word.toLowerCase()),
  );
}

const NAME_WORD = /[\p{L}\p{M}]+/gu;

/** A word without accents and in lowercase: "José" and "jose" are the same name. */
function foldWord(word: string): string {
  return word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/**
 * The text without the person's name, word by word, wherever it is written as a name (starting with
 * a capital), however it was typed or accented, so "Fulana de Tal" goes even when the name is
 * "Fulana Maria de Tal" and "José" goes when "jose" was typed. Two name words in a row go in any
 * case ("ana souza"); one alone in lowercase stays ("tal"); a company that shares a word with the person's name loses it, a price paid on purpose.
 */
function removeName(text: string, names: ReadonlySet<string>): string {
  if (names.size === 0) return text;
  // Words and what is between them, alternating: ["", "Ana", " ", "souza", "."].
  const pieces = text.split(/([\p{L}\p{M}]+)/u);
  const isName = (index: number) => names.has(foldWord(pieces[index] ?? ''));
  const isParticle = (index: number) => NAME_PARTICLES.has(foldWord(pieces[index] ?? ''));
  const joins = (index: number) => /^[\s'’-]+$/u.test(pieces[index] ?? '');
  /** A name word next to this one, over spaces, hyphens, apostrophes and particles ("ana de souza"). */
  const nameBeside = (index: number, step: -2 | 2): boolean => {
    for (let next = index + step; joins(next - step / 2); next += step) {
      if (isName(next)) return true;
      if (!isParticle(next)) return false;
    }
    return false;
  };
  return pieces
    .map((piece, index) => {
      if (index % 2 === 0 || !isName(index)) return piece;
      // Two name words together are the name in any case ("ana souza"); one alone only with a capital.
      const inRun = nameBeside(index, -2) || nameBeside(index, 2);
      return inRun || /^\p{Lu}/u.test(piece) ? ' ' : piece;
    })
    .join('');
}
