import type { Location, Profile } from './resume';
import { FIELD_SEPARATOR, trimSeparators } from './text';

/** Contact details found in the resume header: e-mail, phone, LinkedIn and other links, city. */
export interface Contact {
  readonly email?: string;
  readonly phone?: string;
  readonly url?: string;
  readonly location?: Location;
  readonly profiles: readonly Profile[];
}

/**
 * Every repeat is capped (64 before the "@", as in RFC 5321; 253 for the domain) so the search
 * stays linear on a long line with no "@" in it.
 */
const EMAIL = /[\p{L}\d._%+-]{1,64}@[\p{L}\d.-]{1,253}\.[\p{L}]{2,24}/u;
const EVERY_EMAIL = new RegExp(EMAIL.source, 'gu');

/**
 * Phone numbers: Brazilian "(51) 99999-1234", "+55 51 99999 1234" and American
 * "(415) 555-0134", "+1 415-555-0134". At least 10 digits, at most 13. A CPF (the Brazilian tax ID)
 * typed without dots has 11 digits too, so a number right after that word is not a phone.
 */
const PHONE =
  /(?<![\d/]|\bcpf[\sn:.º°-]{0,6})(?:\+\d{1,3}[\s.-]?)?\(?\d{2,3}\)?[\s.-]?\d{3,5}[\s.-]?\d{4}(?!\d)/iu;

/** Links. Capped like `EMAIL`: 63 characters a label, 10 labels, 2,000 for the path. */
const URL_LIKE =
  /\b(?:https?:\/\/)?(?:www\.)?[a-z\d-]{1,63}(?:\.[a-z\d-]{1,63}){0,10}\.[a-z]{2,24}(?:\/[^\s|,;]{0,2000})?/giu;

/** Social networks recognized by their domain, as JSON Resume `profiles`. */
const NETWORKS: readonly { readonly network: string; readonly host: RegExp }[] = [
  { network: 'LinkedIn', host: /(?:^|\.)linkedin\.com$/ },
  { network: 'GitHub', host: /(?:^|\.)github\.com$/ },
  { network: 'GitLab', host: /(?:^|\.)gitlab\.com$/ },
  { network: 'Behance', host: /(?:^|\.)behance\.net$/ },
];

/** Brazilian states and US states (plus DC), the regions a "City, ST" line may end with. */
const REGIONS = new Set(
  (
    'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO ' +
    'AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM ' +
    'NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC'
  ).split(' '),
);

/** "Porto Alegre, RS", "Austin, TX": a city and a two-letter state after a comma. */
const CITY_REGION =
  /^([\p{Lu}][\p{L}'.]*(?:\s+(?:d[aeo]s?|[\p{Lu}][\p{L}'.]*))*)\s*[,–-]\s*([A-Z]{2})$/u;

function cityRegion(piece: string): Location | undefined {
  const match = CITY_REGION.exec(piece);
  return match?.[1] && match[2] && REGIONS.has(match[2])
    ? { city: match[1], region: match[2] }
    : undefined;
}

/** "Austin, TX": a city and its state, and nothing else. */
export function isCityRegion(piece: string): boolean {
  return cityRegion(piece) !== undefined;
}

/** True for the two letters of a Brazilian or an American state. */
export function isRegion(piece: string): boolean {
  return REGIONS.has(piece);
}

/** Top-level domains accepted for a bare link without "https://" (so "Node.js" is not a link). */
const BARE_LINK_TLD = /\.(?:com|net|org|io|dev|me|app|br|co|info|site|tech|page)$/i;

/**
 * The first e-mail and phone number of a text. E-mails are cut out in one walk over the text, and
 * the phone is looked for in the rest: the digits of "ana.11900000000@…" are not a phone number.
 */
export function findEmailAndPhone(text: string): {
  readonly email: string | undefined;
  readonly phone: string | undefined;
  /** The text with every e-mail cut out. */
  readonly rest: string;
} {
  let email: string | undefined;
  // Most texts have no "@" left to find; asking first spares the walk.
  const rest = text.includes('@')
    ? text.replace(EVERY_EMAIL, (match) => {
        email ??= match;
        return ' ';
      })
    : text;
  return { email, phone: PHONE.exec(rest)?.[0].trim(), rest };
}

const EVERY_PHONE = new RegExp(PHONE.source, 'giu');

/**
 * An address: a labeled one ("Endereço: …", "CEP: …") or a street name ("Rua Exemplo, 100") up to
 * the next separator, and a CEP written "00000-000". "Rua" must be followed by a name or a number,
 * so "trabalho de rua" stays.
 */
const ADDRESS =
  /(?<![\p{L}\d])(?:(?:endere[cç]o|address)\s*:|(?:cep|zip(?: code)?)\s*:?\s*(?=\d))[^|·•;\n]{0,120}|(?<!\d)\d{5}-\d{3}(?!\d)/giu;
/**
 * A street: "Rua das Flores, 120", "Av. Brasil 500" or "123 Main St, Austin", up to the next
 * separator. Case matters here: with the `i` flag, `\p{Lu}` would also take a lowercase letter.
 */
const STREET =
  /(?<![\p{L}\d])(?:[Rr]ua|[Aa]venida|[Aa]v\.|[Aa]lameda|[Tt]ravessa|[Rr]odovia|[Pp]ra[çc]a|[Ss]treet|[Aa]venue)\s+(?:(?:d[aeo]s?|de)\s+)?(?=[\p{Lu}\d])[^|·•;\n]{0,120}|(?<![\p{L}\d])\d{1,6}\s+(?:[\p{Lu}][\p{L}.']*\s+){1,4}(?:St|Street|Ave|Avenue|Rd|Road|Blvd|Boulevard|Dr|Drive|Ln|Lane|Way|Ct|Court)\b\.?[^|·•;\n]{0,80}/gu;

/**
 * A street written short or in lowercase, when a number follows its name: "R. das Flores 120",
 * "rua das flores 120", "Av Paulista 1000", "Estr. do Mato 50". Without the number, or when a
 * joining word follows ("rua com 10000 clientes"), "trabalho de rua" stays. It stops at the number
 * and the complements named after it ("apto 32", "bairro batel"), so the rest of the sentence stays.
 */
const SHORT_STREET =
  /(?<![\p{L}\d])(?:rua|r\.|avenida|av\.?|estrada|estr\.|alameda|al\.|travessa|tv\.|rodovia|rod\.|pra[çc]a)\s+(?:d[aeo]s?\s+)?(?!(?:com|e|em|para|sem|por|que|a|o|os|as|no|na|um|uma|with|and|for)\s)[\p{L}'.]+(?:\s+[\p{L}'.]+){0,3},?\s+\d{1,5}(?!\d)(?:\s*[,–-]?\s*(?:apto?\.?|apartamento|bloco|bl\.|casa|sala|conjunto|cj\.?|andar|fundos|lote|quadra|bairro)(?!\p{L})\s*[\p{L}\d]*){0,5}/giu;

/** "Porto Alegre, RS", "São Paulo - SP" or "Curitiba/PR" anywhere, when the letters are a state. */
const EVERY_CITY_REGION =
  /(?<![\p{L}\d])[\p{Lu}][\p{L}'.]*(?:\s+(?:d[aeo]s?|[\p{Lu}][\p{L}'.]*)){0,4}\s*[,/–-]\s*([A-Z]{2})(?![\p{L}\d])/gu;

/**
 * A link written without "https://": with "www.", a path, or a lowercase domain. "ASP.NET" also
 * ends in a common domain, but nobody types a link with the domain ending in capitals.
 */
function isLink(candidate: string): boolean {
  if (!toUrl(candidate)) return false;
  if (/^(?:https?:\/\/|www\.)/i.test(candidate) || candidate.includes('/')) return true;
  return !/\p{Lu}/u.test(candidate.split('.').at(-1) ?? '');
}

/**
 * The text with every e-mail, phone number, link, address and "City, ST" cut out, wherever they are
 * written: what may be sent to an AI provider. Text with none of them comes back unchanged. A
 * company followed by its state ("Mercado Exemplo, SP") goes too: a price paid on purpose.
 */
export function removeContactDetails(text: string): string {
  let found = false;
  const cut = () => {
    found = true;
    return ' ';
  };
  const rest = findEmailAndPhone(text)
    .rest.replace(EVERY_PHONE, cut)
    .replace(URL_LIKE, (match) => (isLink(match) ? cut() : match))
    .replace(ADDRESS, cut)
    .replace(STREET, cut)
    .replace(SHORT_STREET, cut)
    .replace(EVERY_CITY_REGION, (match, region: string) => (REGIONS.has(region) ? cut() : match));
  return found || rest !== text ? rest.replace(/[ \t]{2,}/g, ' ').trim() : text;
}

export function findContact(lines: readonly string[]): Contact {
  const text = lines.join('\n');
  const { email, phone, rest } = findEmailAndPhone(text);

  const profiles: Profile[] = [];
  let url: string | undefined;
  for (const [candidate] of rest.matchAll(URL_LIKE)) {
    const href = toUrl(candidate);
    if (!href) continue;
    const network = NETWORKS.find(({ host }) => host.test(href.hostname));
    if (network) {
      const username = href.pathname.split('/').filter(Boolean).at(-1);
      profiles.push({ network: network.network, url: href.href, ...(username && { username }) });
    } else {
      url ??= href.href;
    }
  }

  const location = findLocation(lines);
  return {
    ...(email && { email }),
    ...(phone && { phone }),
    ...(url && { url }),
    ...(location && { location }),
    profiles,
  };
}

/** The pieces of a header line, split on "|", "·", "•" and dashes surrounded by spaces. */
export function headerPieces(line: string): string[] {
  return line
    .split(FIELD_SEPARATOR)
    .map(trimSeparators)
    .filter((piece) => piece !== '');
}

function findLocation(lines: readonly string[]): Location | undefined {
  for (const line of lines) {
    for (const piece of headerPieces(line)) {
      const location = cityRegion(piece);
      if (location) return location;
    }
  }
  return undefined;
}

/** True when a header piece is contact data (e-mail, phone, link or "City, ST"). */
export function isContactPiece(piece: string): boolean {
  return (
    EMAIL.test(piece) ||
    PHONE.test(piece) ||
    cityRegion(piece) !== undefined ||
    [...piece.matchAll(URL_LIKE)].some(([candidate]) => toUrl(candidate) !== undefined)
  );
}

/** What people write before a contact detail; it says nothing once the detail was read. */
const CONTACT_LABEL =
  /(?<![\p{L}\d])(?:tel(?:efone)?|fone|cel(?:ular)?|whats ?app|e-?mail|phone|mobile|cell|linked ?in|git ?hub|git ?lab|behance|portf[oó]lio|site|website|conta(?:to|ct)|cidade|location|localiza[cç][aã]o)(?![\p{L}\d])/giu;

/** Fewer letters and digits than this is debris: the "55" of a phone number. */
const MIN_LEFTOVER = 3;

/**
 * What a contact piece says beyond the details that were read from it: a second phone number, a
 * street before the city. Empty when nothing is left but labels and punctuation.
 */
export function contactLeftover(piece: string, contact: Contact): string {
  const { email, phone, url, location, profiles } = contact;
  const known = new Set([url, ...profiles.map((profile) => profile.url)]);
  let rest = piece;
  for (const value of [email, phone]) if (value) rest = rest.replace(value, ' ');
  rest = rest.replace(URL_LIKE, (match) => (known.has(toUrl(match)?.href) ? ' ' : match));
  const place = cityRegion(rest.trim());
  if (place && place.city === location?.city && place.region === location?.region) return '';
  const words = rest.replace(CONTACT_LABEL, ' ').replace(/[^\p{L}\d]/gu, '');
  return words.length < MIN_LEFTOVER ? '' : trimSeparators(rest.replace(/\s+/g, ' '));
}

function toUrl(candidate: string): URL | undefined {
  // "Node.js" or "B.Sc" are not links: without a scheme, the domain must end in a common TLD.
  const hasScheme = /^https?:\/\//i.test(candidate);
  try {
    const parsed = new URL(hasScheme ? candidate : `https://${candidate}`);
    return hasScheme || BARE_LINK_TLD.test(parsed.hostname) ? parsed : undefined;
  } catch {
    return undefined;
  }
}
