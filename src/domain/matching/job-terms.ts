import { breakLongLines, fold, stripBullet } from '../resume/text';
import { tokenize, type Token } from './normalize';
import { buildIndex, findInTokens, type TermIndex } from './term-index';
import { TERM_GROUPS, type TermCategory, type TermGroup } from './term-table';

/**
 * Reading a job description: which terms it asks for, and whether each is required or a plus.
 * The text is pasted by the user and untrusted, so its length is checked before any rule runs,
 * long lines are broken before they are scanned, and every step is linear in the text's length.
 */

/** A job description is one or two pages; 20 thousand characters leaves plenty of room. */
export const JOB_TEXT_MAX_CHARACTERS = 20_000;

/** Lines are scanned in pieces of at most this length (nothing is dropped). */
const MAX_LINE_LENGTH = 1_000;

export type TermImportance = 'required' | 'nice';

/** One thing the job asks for. */
export interface JobTerm {
  /** Stable key: the group id, or `other:<word>` for a term found outside the table. */
  readonly id: string;
  /** As the job first wrote it: "Power BI". */
  readonly label: string;
  readonly category: TermCategory;
  readonly importance: TermImportance;
  readonly group: TermGroup;
  /** The names of the group the job used. A resume using one of them has the term as is. */
  readonly names: readonly number[];
}

export type JobTermsResult =
  | { readonly ok: true; readonly terms: readonly JobTerm[] }
  | { readonly ok: false; readonly error: 'empty' | 'too-long' };

interface ExtractOptions {
  /** Defaults to `JOB_TEXT_MAX_CHARACTERS`. Tests pass a larger value to measure speed. */
  readonly maxCharacters?: number;
}

const tableIndex: TermIndex = buildIndex(TERM_GROUPS);

/** Finds the terms a job description asks for, in the order it first mentions them. */
export function extractJobTerms(text: string, options: ExtractOptions = {}): JobTermsResult {
  if (text.length > (options.maxCharacters ?? JOB_TEXT_MAX_CHARACTERS)) {
    return { ok: false, error: 'too-long' };
  }
  if (text.trim() === '') return { ok: false, error: 'empty' };

  const terms = new Map<string, MutableTerm>();
  let section: SectionKind = 'neutral';

  for (const line of breakLongLines(text.split(/\r\n|\r|\n/u), MAX_LINE_LENGTH)) {
    const heading = headingKind(line);
    if (heading) {
      section = heading;
      continue;
    }
    if (section === 'ignored') continue;
    const importance: TermImportance =
      section === 'nice' || hasNiceMarker(line) ? 'nice' : 'required';

    const { found, leftover } = findInTokens(line, tokenize(line), tableIndex);
    const hits = found.map((term) => ({ ...term.ref, raw: term.raw, start: term.start }));
    if (/\p{Ll}/u.test(line)) {
      for (const token of leftover.filter(isUnlistedTerm)) {
        hits.push({ group: unlistedGroup(token), name: 0, raw: token.raw, start: token.start });
      }
    }
    // In the order the line writes them, so the lists follow the job ad.
    for (const hit of hits.sort((a, b) => a.start - b.start)) {
      add(terms, hit.group.id, hit.group, hit.name, hit.raw, importance);
    }
  }
  return { ok: true, terms: [...terms.values()].map(toJobTerm) };
}

interface MutableTerm {
  id: string;
  label: string;
  group: TermGroup;
  importance: TermImportance;
  names: Set<number>;
}

/** A term asked for twice keeps its first label; required wins over nice to have. */
function add(
  terms: Map<string, MutableTerm>,
  id: string,
  group: TermGroup,
  name: number,
  label: string,
  importance: TermImportance,
): void {
  const existing = terms.get(id);
  if (existing) {
    existing.names.add(name);
    if (importance === 'required') existing.importance = 'required';
    return;
  }
  terms.set(id, { id, label, group, importance, names: new Set([name]) });
}

function toJobTerm(term: MutableTerm): JobTerm {
  return {
    id: term.id,
    label: term.label,
    category: term.group.category,
    importance: term.importance,
    group: term.group,
    names: [...term.names].sort((a, b) => a - b),
  };
}

// ---------------------------------------------------------------------------------------------
// Sections: "Requisitos", "Diferenciais", "Benefícios"…

type SectionKind = 'required' | 'nice' | 'neutral' | 'ignored';

/** Headings, folded (lowercase, no accents). A line equal to one of them starts a section. */
const HEADINGS: Readonly<Record<SectionKind, readonly string[]>> = {
  required: [
    'requisitos',
    'requisitos obrigatorios',
    'requisitos e qualificacoes',
    'requisitos tecnicos',
    'pre-requisitos',
    'qualificacoes',
    'qualificacoes necessarias',
    'o que buscamos',
    'o que esperamos de voce',
    'o que voce precisa ter',
    'exigencias',
    'competencias',
    'conhecimentos',
    'conhecimentos tecnicos',
    'habilidades',
    'perfil',
    'perfil desejado',
    'formacao',
    'requirements',
    'required qualifications',
    'minimum qualifications',
    'basic qualifications',
    'qualifications',
    'what you need',
    'what you bring',
    "what we're looking for",
    'what we are looking for',
    'must have',
    'must-haves',
    'skills',
    'you have',
  ],
  nice: [
    'diferenciais',
    'diferencial',
    'sera um diferencial',
    'serao diferenciais',
    'desejavel',
    'desejaveis',
    'requisitos desejaveis',
    'conhecimentos desejaveis',
    'nice to have',
    'nice-to-have',
    'nice to haves',
    'preferred qualifications',
    'preferred skills',
    'desired skills',
    'desired qualifications',
    'nice to have skills',
    'nice-to-have skills',
    'preferred',
    'bonus points',
    'bonus',
    'pluses',
    "it's a plus",
  ],
  neutral: [
    'responsabilidades',
    'responsabilidades e atribuicoes',
    'atividades',
    'principais atividades',
    'atribuicoes',
    'o que voce vai fazer',
    'sobre a vaga',
    'descricao da vaga',
    'descricao',
    'responsibilities',
    "what you'll do",
    'what you will do',
    'about the role',
    'the role',
    'your role',
  ],
  ignored: [
    'beneficios',
    'o que oferecemos',
    'sobre nos',
    'sobre a empresa',
    'quem somos',
    'local de trabalho',
    'salario',
    'remuneracao',
    'como se candidatar',
    'etapas do processo',
    'benefits',
    'perks',
    'what we offer',
    'about us',
    'about the company',
    'who we are',
    'compensation',
    'salary',
    'how to apply',
    'equal opportunity',
  ],
};

const HEADING_KIND = new Map<string, SectionKind>(
  (Object.entries(HEADINGS) as [SectionKind, readonly string[]][]).flatMap(([kind, headings]) =>
    headings.map((heading) => [heading, kind] as const),
  ),
);

/** Headings are short; longer lines are never compared, which keeps the check cheap. */
const MAX_HEADING_LENGTH = 60;

/**
 * "## Requisitos:" or "DIFERENCIAIS" → its section kind; anything else → undefined. A short line
 * that ends with a colon and says it is a plus ("Habilidades desejadas:") also opens a
 * nice-to-have section, so headings outside the list still work.
 */
export function headingKind(line: string): SectionKind | undefined {
  if (line.length > MAX_HEADING_LENGTH) return undefined;
  const key = fold(stripBullet(line))
    .replace(/^[#*\s]+/u, '')
    .replace(/[\s:*.–—-]+$/u, '');
  const known = HEADING_KIND.get(key);
  if (known) return known;
  return /:[\s*]*$/u.test(line) && NICE_MARKER.test(key) ? 'nice' : undefined;
}

/** Words that make one line a plus even inside "Requisitos": "Inglês será um diferencial". */
const NICE_MARKER =
  /\b(?:diferencia|desejave|desejad|nao obrigatori|preferencialmente|nice to have|a plus|preferred|preferably|desired|bonus)/u;

function hasNiceMarker(line: string): boolean {
  return NICE_MARKER.test(fold(line));
}

// ---------------------------------------------------------------------------------------------
// Terms outside the table: acronyms ("SAP", "ITIL") and tech names ("C#", "Svelte.js").

/** Short capitalized words that are not skills: grammar, places, contract types, benefits. */
const NOT_TERMS = new Set(
  [
    // Portuguese and English short words, when a heading or phrase is in capitals
    'A AS AO AOS DA DAS DE DO DOS E EM NA NAS NO NOS O OS OU UM UMA COM SEM POR PARA QUE SE SUA',
    'SEU VOCE AND OR THE FOR TO OF IN ON AT WITH YOU OUR WE IS ARE BE AN BY IT IF NOT ALL NEW OK',
    'I II III IV MUST ONLY MUITO MAIS BEM BOM BOA NOVO NOVA TODO TODA ANOS AREA HOJE JA',
    // Brazilian job-ad words: contract, benefits, documents, places
    'CLT PJ VR VA VT PLR PPR RH TI PCD CNH CEP CPF CNPJ RG LTDA SA ME EPP MEI EAD BR SP RJ MG PR',
    'SC RS BA DF PE CE GO PA AM ES MT MS PB RN AL PI MA RO AC AP RR LGBT LGBTQ LGBTQI EUA CEO CTO',
    'CFO COO JR SR PL VAGA',
    // American job-ad words
    'US USA UK EU NY NYC CA TX HR PTO EEO EOE DEI LLC INC CO FAQ ASAP HQ ET PT PST EST PM USD BRL',
    'YOE',
  ]
    .join(' ')
    .split(' '),
);

/**
 * An acronym: 2 to 5 ASCII capitals or digits, starting with a capital ("SAP", "ITIL", "S3").
 * ASCII only, so a Portuguese word in capitals ("NÃO", "ÓTIMO") is never taken for one.
 */
const ACRONYM = /^[A-Z][A-Z0-9]{1,4}$/;

/** A technology written with symbols: "C#", "F#", "Svelte.js". */
const TECH_NAME = /^\p{L}[\p{L}\d]*(?:[+#]+|\.js)$/iu;

/**
 * A word the table does not know but that still names a skill. Only acronyms and tech names,
 * and only on lines with lowercase letters (a line in capitals is a heading, not a list of
 * acronyms). Ordinary words are never guessed: that is what the table is for.
 */
function isUnlistedTerm(token: Token): boolean {
  if (NOT_TERMS.has(token.raw)) return false;
  return ACRONYM.test(token.raw) || TECH_NAME.test(token.raw);
}

function unlistedGroup(token: Token): TermGroup {
  return { id: `other:${token.key}`, category: 'other', names: [[token.raw]] };
}
