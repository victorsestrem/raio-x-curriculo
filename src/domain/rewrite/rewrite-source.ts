import { formatDates } from '../export/resume-document';
import { resumeToLines } from '../matching/resume-lines';
import { tokenize } from '../matching/normalize';
import { buildIndex, findInTokens } from '../matching/term-index';
import { TERM_GROUPS } from '../matching/term-table';
import { isCityRegion } from '../resume/contact';
import type { ParsedResume } from '../resume/resume';
import { rulesFor, type ResumeFormat } from '../resume/resume-format';
import { headingKind } from '../resume/sections';
import {
  addRemoved,
  NOTHING_REMOVED,
  scrubOutgoingText,
  type RemovedCounts,
} from './outgoing-text';

/** A piece of the resume as the AI sees it, with the id its answer, or an edit, refers to. */
export interface RewriteItem {
  readonly id: string;
  readonly text: string;
}

export interface RewriteExperience {
  /** Position, company and dates: "Analista de BI · Mercado Exemplo · 2021-03 – atual". */
  readonly title: RewriteItem;
  readonly bullets: readonly RewriteItem[];
}

/**
 * The resume as the AI sees it, built from a list of allowed fields: the summary, each job's
 * position, company, dates and bullets, each course and the skills. Never the header, the headline
 * or text the reader could not place. The screen shows exactly this, and the person may edit it.
 */
export interface RewriteSource {
  readonly summary: RewriteItem;
  readonly experiences: readonly RewriteExperience[];
  readonly education: readonly RewriteItem[];
  readonly skills: readonly RewriteItem[];
}

/** What was taken out, to say so on the screen: the name's words as written, and the rest by kind. */
export interface RemovedFromSource extends RemovedCounts {
  readonly names: readonly string[];
}

export const SUMMARY_ID = 'summary';

const bulletId = (job: number, bullet: number) => `w${String(job)}.${String(bullet)}`;

/**
 * Builds what is shown and then sent to the AI. Pure: the same resume and name always give the same
 * source. Only the words in `nameToCut`, the name the person sees in the field, are cut as a name,
 * plus what `scrubOutgoingText` takes out; the person checks the rest on the screen.
 */
export function buildRewriteSource(
  { resume }: ParsedResume,
  nameToCut: string,
): { readonly source: RewriteSource; readonly removed: RemovedFromSource } {
  const names = new Set(nameWords(nameToCut).map(foldWord));
  let counts = NOTHING_REMOVED;
  const cutNames = new Set<string>();
  const clean = (id: string, text: string | undefined): RewriteItem => {
    const swept = scrubOutgoingText(text ?? '');
    counts = addRemoved(counts, swept.removed);
    const named = removeName(swept.text, names);
    for (const word of named.removed) cutNames.add(word);
    return { id, text: named.text.replace(/\s{2,}/g, ' ').trim() };
  };
  const joined = (id: string, ...parts: (string | undefined)[]) =>
    clean(id, parts.filter(Boolean).join(' · '));
  const filled = (item: RewriteItem) => item.text !== '';

  const source: RewriteSource = {
    summary: clean(SUMMARY_ID, resume.basics.summary),
    experiences: resume.work.map((job, jobIndex) => ({
      title: joined(
        `w${String(jobIndex)}`,
        job.position,
        job.name,
        dateRange(job.startDate, job.endDate),
      ),
      bullets: job.highlights
        .map((text, index) => clean(bulletId(jobIndex, index), text))
        .filter(filled),
    })),
    education: resume.education
      .map((course, index) =>
        joined(
          `e${String(index)}`,
          course.degree ?? [course.studyType, course.area].filter(Boolean).join(', '),
          course.institution,
          dateRange(course.startDate, course.endDate),
        ),
      )
      .filter(filled),
    skills: resume.skills
      .map((skill, index) =>
        clean(
          `s${String(index)}`,
          skill.keywords.length > 0 ? `${skill.name}: ${skill.keywords.join(', ')}` : skill.name,
        ),
      )
      .filter(filled),
  };
  return { source, removed: { ...counts, names: [...cutNames] } };
}

/**
 * The source with the person's edits, by item id. An emptied bullet, course or skill is left out,
 * so it is not sent and gets no new sentence; the summary may be emptied.
 */
export function editRewriteSource(
  source: RewriteSource,
  edits: ReadonlyMap<string, string>,
): RewriteSource {
  const edit = (item: RewriteItem): RewriteItem => ({
    id: item.id,
    text: edits.get(item.id) ?? item.text,
  });
  const kept = (items: readonly RewriteItem[]) =>
    items.map(edit).filter((item) => item.text.trim() !== '');
  return {
    summary: edit(source.summary),
    experiences: source.experiences.map((job) => ({
      title: edit(job.title),
      bullets: kept(job.bullets),
    })),
    education: kept(source.education),
    skills: kept(source.skills),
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
  return `${start ?? '?'} – ${end ?? 'atual'}`;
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

/** The name the reader found, unless it is or has a title word such as "Currículo". */
function readName({ resume }: ParsedResume): string | undefined {
  const { name } = resume.basics;
  return name && !TITLE_WORD.test(foldWord(name)) ? name : undefined;
}

const TERMS = buildIndex(TERM_GROUPS);

/** "Analista de Dados" is all known terms; "Ruby Costa" is a name with one in it. */
function allKnownTerms(candidate: string): boolean {
  const { found, leftover } = findInTokens(candidate, tokenize(candidate), TERMS);
  return found.length > 0 && leftover.every((token) => NAME_PARTICLES.has(token.key));
}

/**
 * What the name field starts with: the name the reader found, or a guess from the header, whichever
 * looks like a name. Empty when neither does: a heading ("Dados Pessoais"), a known term ("Analista
 * de Dados"), a position the body already has, or a city. The person sees the text either way.
 */
export function suggestedName(parsed: ParsedResume): string {
  const { basics, work } = parsed.resume;
  const taken = new Set(
    [basics.label, basics.location?.city, ...work.map((job) => job.position)].map((text) =>
      foldWord(text ?? ''),
    ),
  );
  const looksLikeName = (candidate: string) =>
    candidate !== '' &&
    !RESUME_TITLE.test(candidate) &&
    headingKind(candidate) === undefined &&
    !allKnownTerms(candidate) &&
    !taken.has(foldWord(candidate)) &&
    !isCityRegion(candidate);
  return [readName(parsed) ?? '', guessName(parsed)].find(looksLikeName) ?? '';
}

/**
 * A guess at the name, to fill in the field the person checks, never to cut on its own: the first
 * piece of the header's first line, split where the reader joins pieces (" · ") or the resume did
 * (" - ", "–", "|"), skipping a title such as "Currículo Vitae". Empty when there is no header.
 */
function guessName({ unclassified }: ParsedResume): string {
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
function removeName(
  text: string,
  names: ReadonlySet<string>,
): { readonly text: string; readonly removed: readonly string[] } {
  if (names.size === 0) return { text, removed: [] };
  const removed: string[] = [];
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
  const rest = pieces
    .map((piece, index) => {
      if (index % 2 === 0 || !isName(index)) return piece;
      // Two name words together are the name in any case ("ana souza"); one alone only with a capital.
      const inRun = nameBeside(index, -2) || nameBeside(index, 2);
      if (!inRun && !/^\p{Lu}/u.test(piece)) return piece;
      removed.push(piece);
      return ' ';
    })
    .join('');
  return { text: rest, removed };
}
