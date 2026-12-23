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
/** Spaces, dots and every kind of dash between the blocks of a phone, never a line break. */
const DASH = String.raw`[\-\u2010-\u2015\u2212]`;
/** Spaces, or a dot or a dash with spaces around it: "90000 - 0000". */
const SEP = String.raw`(?:[ \t]*[.\-\u2010-\u2015\u2212][ \t]*|[ \t]+)`;
/**
 * Phones by their known shapes only: international with "+"; Brazilian with area code (10 or 11
 * digits, blocks 4-4 or 5-4, or 55 and the number); 0800; Brazilian without area code, with a dash
 * (3333-4444); US 3-3-4. A "+" needs eight digits or more.
 * A number with thousands separators ("1.500.000", "10 000 000") or a list of years stays.
 */
const PHONE = new RegExp(
  String.raw`(?<![\d\p{L}])(?:\+\d{1,3}(?:${SEP}?\(?\d{1,5}\)?){2,5}|55\d{10,11}|0800${SEP}?\d{3}${SEP}?\d{4}|(?:\(\d{3}\)${SEP}?|\d{3}${SEP})\d{3}${SEP}\d{4}|\(?\d{2}\)?${SEP}?\d{4,5}${SEP}?\d{4}|\d{4,5}${DASH}\d{4})(?![\d\p{L}])`,
  'gu',
);
const CURRENCY_BEFORE = /(?:R\$|US\$|U\$|\$|€|£)\s*$/u;
/** Two years with a dash between them ("2018-2021") are a period, not a phone. */
const YEARS = new RegExp(String.raw`(?:^|\D)(?:19|20)\d{2}${SEP}(?:19|20)\d{2}$`, 'u');
/** "+500 clientes", "+150%": a "+" with fewer than eight digits is an amount, not a phone. */
const SHORT_PLUS = /^\+(?:\D*\d){1,7}\D*$/u;
/**
 * "+10.000.000 de acessos": a "+" before one or two groups of thousands is an amount; three groups
 * ("+351.912.345.678") are a phone.
 */
const GROUPED_AMOUNT = /^\+\d{1,3}(?:[.,]\d{3}){1,2}$/u;
/** A CEP after its label, written "01.310-100" or "01310100". */
const LABELED_CEP = new RegExp(String.raw`(\bCEP:?\s*)\d{2}\.?\d{3}${DASH}?\d{3}(?!\d)`, 'giu');
/** CPF "000.000.000-00", RG "00.000.000-0" and CEP "00000-000", by their full shape. */
const DOCUMENT = new RegExp(
  String.raw`(?<![\d\p{L}])(?:\d{3}\.\d{3}\.\d{3}${DASH}\d{2}|\d{1,2}\.\d{3}\.\d{3}${DASH}[\dxX]|\d{5}${DASH}\d{3})(?![\d\p{L}])`,
  'gu',
);
/** Labels after which a bare domain is a contact: "Site: ana.dev", "LinkedIn:ana". */
const CONTACT_LABEL =
  /^(?:site|website|web|portf[oó]lio|linkedin|github|gitlab|behance|blog|instagram)$/iu;
const DOMAIN = /^[\p{L}\d_-]+(?:\.[\p{L}\d_-]+)*\.\p{L}{2,}$/u;
const EDGE_PUNCTUATION = /^[("'“‘[]+|[)"'”’\],.;:!?]+$/gu;

/**
 * The sweep over every text sent to an AI, resume and job alike. It takes out only what has a shape
 * nothing else has: e-mails (also written "＠", "%40" or "[at]"), phones, links, and CPF, RG
 * and CEP. Everything else stays, words with a slash included ("CI/CD", "React/Next.js"):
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
    .replace(LABELED_CEP, (_, label: string) => {
      removed.documents += 1;
      return label;
    })
    .replace(DOCUMENT, () => {
      removed.documents += 1;
      return ' ';
    })
    .replace(PHONE, (run, offset: number, whole: string) => {
      // A run with "+" or an area code in parentheses is a phone, years or not.
      if ((YEARS.test(run) && !/^[+(]/u.test(run)) || SHORT_PLUS.test(run)) return run;
      if (GROUPED_AMOUNT.test(run)) return run;
      if (CURRENCY_BEFORE.test(whole.slice(0, offset))) return run;
      removed.phones += 1;
      return ' ';
    })
    .split(/(\s+)/u)
    .map((word, index, words) => {
      const bare = word.replace(EDGE_PUNCTUATION, '');
      if (bare.includes('@')) {
        removed.emails += 1;
        return ' ';
      }
      if (isLink(bare, words[index - 2] ?? '')) {
        removed.links += 1;
        return ' ';
      }
      return word;
    })
    .join('');
  return { text: rest.replace(/\s{2,}/gu, ' ').trim(), removed };
}

/**
 * A link: "https://…", "www.…", a domain with a path ("linkedin.com/in/ana") or a domain right after
 * a contact label ("Site: ana.dev", "Portfólio:ana.dev"). A bare domain in a sentence stays
 * ("Booking.com", "Three.js", "draw.io"): the person sees it in the preview.
 */
function isLink(word: string, before: string): boolean {
  if (/https?:\/\/|www\./iu.test(word)) return true;
  const pieces = word.split(/[|;,]|:(?!\/\/)/u);
  const labeled = (index: number) =>
    index === 0
      ? /:$/u.test(before) && CONTACT_LABEL.test(before.slice(0, -1))
      : CONTACT_LABEL.test(pieces[index - 1] ?? '');
  return pieces.some((piece, index) => {
    const [host = '', ...path] = piece.replace(EDGE_PUNCTUATION, '').split('/');
    if (!DOMAIN.test(host) || isKnownTerm(host)) return false;
    return path.some((part) => part !== '') || labeled(index);
  });
}

/** "Node.js", "ASP.NET": the whole word is a term the match knows. */
function isKnownTerm(word: string): boolean {
  return findTerms(word, INDEX).some((term) => term.start === 0 && term.end === word.length);
}
