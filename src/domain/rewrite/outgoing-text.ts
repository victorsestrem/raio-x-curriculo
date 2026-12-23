import { buildIndex, findTerms } from '../matching/term-index';
import { TERM_GROUPS } from '../matching/term-table';
import { isRegion, removeContactDetails } from '../resume/contact';

const INDEX = buildIndex(TERM_GROUPS);

/** "ana [at] mail.com", "ana (arroba) mail.com". */
const SPELLED_EMAIL = /\S+\s*[[(]\s*(?:at|arroba)\s*[\])]\s*\S+/giu;

/** "ana at mail dot com". Both words are needed: "at Google" alone is English, not an e-mail. */
const SPOKEN_EMAIL = /\S+\s+at\s+\S+\s+dot\s+\S+/giu;
/** "＠" and "%40" are an "@" in disguise. */
const DISGUISED_AT = /＠|%40/gu;

/**
 * The handle after a network's name, even without a colon: "GitHub ana-souza". A joining word
 * ("GitHub e GitLab") is not a handle, and neither is a product ("GitHub Actions", "LinkedIn Ads").
 */
const NETWORK_HANDLE =
  /(?<![\p{L}\d])(linked ?in|git ?hub|instagram|behance)\s+(?!(?:e|ou|com|and|or|with|para|for|de|do|da|em|in|no|na)(?![\p{L}\d]))([^\s,;·|]+)/giu;
/**
 * A handle starts in lowercase, has a hyphen, a dot, an underscore or a digit, or a capital inside
 * ("AnaSouza"). A capitalized single word ("Anasouza") passes as a product: a known limit.
 */
const HANDLE_SHAPE = /^[\p{Ll}\d@]|[-._\d]|\p{Ll}\p{Lu}/u;

/** A whole date, "12/03/1990": a birth date, never a skill. */
const FULL_DATE = /^\d{1,2}\/\d{1,2}\/\d{2,4}$/u;

/** A contact label and the word after it: "LinkedIn: ana-souza", "Tel: 3333-4444". */
const LABELED_CONTACT =
  /(?<![\p{L}\d])(?:linked ?in|git ?hub|git ?lab|behance|instagram|insta|twitter|facebook|tiktok|telegram|skype|portf[oó]lio|site|website|e-?mail|tel(?:efone)?|fone|cel(?:ular)?|whats ?app|phone|mobile|cell|contato|contact)\s*:\s*\S+/giu;

/** Seven digits or more, with spaces, dots, dashes or parentheses between them: a phone or an ID. */
const DIGIT_RUN = /(?<![\d$€£])\+?\(?\d[\d\s().-]{5,}\d(?!\d)/gu;
const CURRENCY_BEFORE = /(?:R\$|US\$|U\$|\$|€|£)\s*$/u;
/** Runs of digits that are never a phone: "2018-2021", "2021-03-15". */
const NOT_A_PHONE = /^(?:(?:19|20)\d{2}\s*[-–]\s*(?:19|20)\d{2}|\d{4}-\d{2}-\d{2})$/u;

/** "CI/CD", "UI/UX": acronyms joined by a slash. Two states ("SP/RJ") are a place, not a skill. */
const ACRONYM_PAIR = /^[A-Z\d+#.&]{1,6}(?:\/[A-Z\d+#.&]{1,6})+$/u;
const DOMAIN = /^[\p{L}\d_-]+(?:\.[\p{L}\d_-]+)*\.\p{L}{2,}$/u;
const EDGE_PUNCTUATION = /^[("'“‘[]+|[)"'”’\],.;:!?]+$/gu;

/**
 * The last sweep over everything that is sent to an AI, after the fields were chosen from a list of
 * allowed ones. It does not try to recognize contact details one by one; it takes out every word
 * that could be one: anything with "@", with a slash, shaped like a domain of any ending, and every
 * run of seven digits or more. Known terms survive ("Node.js", "CI/CD"); a sum of money keeps its
 * digits when a currency sign comes before it.
 */
export function scrubOutgoingText(text: string): string {
  const rest = removeLongDigitRuns(
    removeContactDetails(
      removeSpelledEmails(text)
        .replace(LABELED_CONTACT, ' ')
        .replace(NETWORK_HANDLE, (match, network: string, raw: string) => {
          const handle = raw.replace(EDGE_PUNCTUATION, '');
          return HANDLE_SHAPE.test(handle) && !isKnownTerm(handle) ? `${network} ` : match;
        }),
    ),
  )
    .split(/(\s+)/u)
    .map((word) => (isContactWord(word.replace(EDGE_PUNCTUATION, '')) ? ' ' : word))
    .join('');
  return rest.replace(/\s{2,}/gu, ' ').trim();
}

/**
 * The sweep for the job ad: it is not the person's, so only what reaches someone goes (e-mails,
 * phones, links and domains). Its vocabulary with a slash stays ("React/Next.js", "SQL/NoSQL"):
 * the AI needs it to match the resume to the job.
 */
export function scrubJobText(text: string): string {
  const rest = removeLongDigitRuns(removeSpelledEmails(text))
    .split(/(\s+)/u)
    .map((word) => (isReachableWord(word.replace(EDGE_PUNCTUATION, '')) ? ' ' : word))
    .join('');
  return rest.replace(/\s{2,}/gu, ' ').trim();
}

function removeSpelledEmails(text: string): string {
  return text.replace(DISGUISED_AT, '@').replace(SPELLED_EMAIL, ' ').replace(SPOKEN_EMAIL, ' ');
}

function removeLongDigitRuns(text: string): string {
  return text.replace(DIGIT_RUN, (run, offset: number, whole: string) => {
    const digits = run.replace(/\D/gu, '').length;
    if (digits < 7 || NOT_A_PHONE.test(run.trim())) return run;
    return CURRENCY_BEFORE.test(whole.slice(0, offset)) ? run : ' ';
  });
}

function isReachableWord(word: string): boolean {
  if (word.includes('@') || /^(?:https?:\/\/|www\.)/iu.test(word)) return true;
  const host = word.split('/')[0] ?? '';
  return DOMAIN.test(host) && !isKnownTerm(host);
}

function isContactWord(word: string): boolean {
  if (word === '') return false;
  if (word.includes('@')) return true;
  if (word.includes('/')) {
    return (
      FULL_DATE.test(word) ||
      !ACRONYM_PAIR.test(word) ||
      word.split('/').every((part) => isRegion(part))
    );
  }
  return DOMAIN.test(word) && !isKnownTerm(word);
}

/** "Node.js", "ASP.NET": the whole word is a term the match knows. */
function isKnownTerm(word: string): boolean {
  return findTerms(word, INDEX).some((term) => term.start === 0 && term.end === word.length);
}
