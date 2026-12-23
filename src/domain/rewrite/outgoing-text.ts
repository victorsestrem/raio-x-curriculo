import { buildIndex, findTerms } from '../matching/term-index';
import { TERM_GROUPS } from '../matching/term-table';

const INDEX = buildIndex(TERM_GROUPS);

/** What the sweep took out, by kind, to tell the person on the screen. */
export interface RemovedCounts {
  readonly emails: number;
  readonly phones: number;
  readonly links: number;
  readonly documents: number;
}

export const NOTHING_REMOVED: RemovedCounts = { emails: 0, phones: 0, links: 0, documents: 0 };

export function addRemoved(a: RemovedCounts, b: RemovedCounts): RemovedCounts {
  return {
    emails: a.emails + b.emails,
    phones: a.phones + b.phones,
    links: a.links + b.links,
    documents: a.documents + b.documents,
  };
}

/** "＠" and "%40" are an "@" in disguise. */
const DISGUISED_AT = /＠|%40/gu;
/** "ana [at] mail.com", "ana (arroba) mail.com". */
const SPELLED_EMAIL = /\S+\s*[[(]\s*(?:at|arroba)\s*[\])]\s*\S+/giu;
/** Seven digits or more, with spaces, dots, dashes or parentheses between them. */
const DIGIT_RUN = /(?<![\d$€£])\+?\(?\d[\d\s().-]{5,}\d(?!\d)/gu;
const CURRENCY_BEFORE = /(?:R\$|US\$|U\$|\$|€|£)\s*$/u;
/** Runs of digits that are never a phone: "2018-2021", "2021-03-15". */
const NOT_A_PHONE = /^(?:(?:19|20)\d{2}\s*[-–]\s*(?:19|20)\d{2}|\d{4}-\d{2}-\d{2})$/u;
/** CPF "000.000.000-00", RG "00.000.000-0" and CEP "00000-000", by their shape. */
const DOCUMENT = /^(?:\d{3}\.?\d{3}\.?\d{3}-?\d{2}|\d{2}\.\d{3}\.\d{3}-?\d|\d{5}-\d{3})$/u;
const DOMAIN = /^[\p{L}\d_-]+(?:\.[\p{L}\d_-]+)*\.\p{L}{2,}$/u;
const EDGE_PUNCTUATION = /^[("'“‘[]+|[)"'”’\],.;:!?]+$/gu;

/**
 * The sweep over every text sent to an AI, resume and job alike. It takes out only what has a shape
 * nothing else has: e-mails (also written "＠", "%40" or "[at]"), phones, links and domains, and
 * CPF, RG and CEP. Everything else stays, words with a slash included ("CI/CD", "React/Next.js"):
 * the person sees the exact text before it goes, and that is where the rest is checked.
 */
export function scrubOutgoingText(text: string): {
  readonly text: string;
  readonly removed: RemovedCounts;
} {
  const removed = { ...NOTHING_REMOVED };
  const rest = text
    .replace(DISGUISED_AT, '@')
    .replace(SPELLED_EMAIL, () => {
      removed.emails += 1;
      return ' ';
    })
    .replace(DIGIT_RUN, (run, offset: number, whole: string) => {
      const digits = run.replace(/\D/gu, '').length;
      if (digits < 7 || NOT_A_PHONE.test(run.trim())) return run;
      if (CURRENCY_BEFORE.test(whole.slice(0, offset))) return run;
      if (DOCUMENT.test(run.trim())) removed.documents += 1;
      else removed.phones += 1;
      return ' ';
    })
    .split(/(\s+)/u)
    .map((word) => {
      const bare = word.replace(EDGE_PUNCTUATION, '');
      if (bare.includes('@')) {
        removed.emails += 1;
        return ' ';
      }
      if (isLink(bare)) {
        removed.links += 1;
        return ' ';
      }
      return word;
    })
    .join('');
  return { text: rest.replace(/\s{2,}/gu, ' ').trim(), removed };
}

/**
 * "https://…", "www.…", "empresa.com.br/vagas": a link, unless it is a known term. A word glued to
 * a label ("Site:https://…", "LinkedIn:linkedin.com/in/…", "a|ana.dev") is looked at piece by piece.
 */
function isLink(word: string): boolean {
  if (/(?:https?:\/\/|www\.)/iu.test(word)) return true;
  return word.split(/[|;,]|:(?!\/\/)/u).some((piece) => {
    const host = piece.replace(EDGE_PUNCTUATION, '').split('/')[0] ?? '';
    return DOMAIN.test(host) && !isKnownTerm(host);
  });
}

/** "Node.js", "ASP.NET": the whole word is a term the match knows. */
function isKnownTerm(word: string): boolean {
  return findTerms(word, INDEX).some((term) => term.start === 0 && term.end === word.length);
}
