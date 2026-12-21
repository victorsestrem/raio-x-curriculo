import { isFieldAllowed, type PersonalDataField, type ResumeFormat } from '../resume/resume-format';
import { trimSeparators } from '../resume/text';

/** A piece of personal data taken out of the resume, as it was written in it. */
export interface RemovedData {
  readonly field: PersonalDataField;
  readonly text: string;
}

export interface PersonalDataFilter {
  readonly removed: readonly RemovedData[];
  /**
   * The text without what the format forbids. `loose` also removes data with no label ("35 anos",
   * "solteira"), for the lines of a resume where people write it; anywhere else those words may be
   * about something else ("empresa familiar, 35 anos").
   */
  strip(text: string, options: { readonly loose: boolean }): string;
}

const DAY_DATE =
  '(?:\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{2,4}|\\d{1,2}º?\\s+(?:de\\s+)?\\p{L}{3,9}\\.?\\s+(?:de\\s+)?\\d{4}|\\p{L}{3,9}\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4})';
const NUMBER = '\\s*(?:n[º°o.]{0,2})?\\s*[:–-]?\\s*';
const word = (pattern: string) =>
  new RegExp(`(?<![\\p{L}\\d])(?:${pattern})(?![\\p{L}\\d])`, 'giu');

/** People also write only the year, or the month and the year, they were born in. */
const BIRTH_YEAR = '(?:\\d{1,2}[/.-]|\\p{L}{3,9}\\.?\\s+(?:de\\s+)?)?(?:19\\d{2}|200\\d)';
/** Where a label can start: "Age: 35", but not "Ticket age: 5 days". */
const PIECE_START = '(?<=^|[|·•,;.(/–—-]\\s{0,3})';

/** Data with its label, or with a shape nothing else has. Every repeat is capped. */
const LABELED: readonly (readonly [PersonalDataField, RegExp])[] = [
  [
    'birthDate',
    word(
      `(?:data de nascimento|nascimento|nascid[oa] em|date of birth|birth ?date|d\\.?o\\.?b\\.?|born(?: on)?)\\s*[:–-]?\\s*${DAY_DATE}`,
    ),
  ],
  [
    'birthDate',
    word(
      `${PIECE_START}(?:data de nascimento|nascimento|nascid[oa] em|date of birth|birth ?date|d\\.?o\\.?b\\.?|born(?: in)?)\\s*[:–-]?\\s*${BIRTH_YEAR}`,
    ),
  ],
  [
    'age',
    word(
      `${PIECE_START}(?:idade|age)\\s*:\\s*\\d{2}(?:\\s+(?:anos|years old|years))?(?!\\s*(?:%|dias|days|mes|month|hor|hour|min))`,
    ),
  ],
  [
    'maritalStatus',
    word(
      '(?:estado civil|marital status)\\s*[:–-]?\\s*(?:uni[ãa]o est[áa]vel|\\p{L}{4,14}(?:\\s?\\(a\\))?)',
    ),
  ],
  ['taxId', word(`c\\.?p\\.?f\\.?${NUMBER}[\\d.-]{11,14}`)],
  ['taxId', word('\\d{3}\\.\\d{3}\\.\\d{3}-\\d{2}')],
  ['taxId', word(`(?:ssn|social security(?: number)?)${NUMBER}\\d{3}-?\\d{2}-?\\d{4}`)],
  [
    'nationalId',
    word(`r\\.?g\\.?${NUMBER}\\d[\\d.]{4,11}(?:-?[\\dx])?(?:\\s+ssp(?:\\s?[/-]\\s?\\p{L}{2})?)?`),
  ],
];

/** The same data with no label: a whole piece between separators, and nothing else in it. */
const LOOSE: readonly (readonly [PersonalDataField, RegExp])[] = [
  ['age', /^\d{2} (?:anos de idade|years old)$/i],
  [
    'maritalStatus',
    /^(?:solteir|casad|divorciad|separad|viúv)[oa](?:\(a\))?$|^uni[ãa]o est[áa]vel$|^(?:single|married|divorced|widowed)$/i,
  ],
];

/**
 * "35 anos" alone may also be time with a tool ("Java, 10 anos"): it is an age when it opens the
 * line or comes beside other personal data.
 */
const BARE_AGE = /^(?:1[4-9]|[2-9]\d) anos$/i;
const PERSONAL = /^(?:brasileir|solteir|casad|divorciad|separad|viúv)[oa](?:\(a\))?$/i;

const PIECE_SEPARATOR = /(\s*[|·•,;/]\s*|\s+[–—-]\s+)/u;

/** Finds and removes the personal data the format says must not be on the resume. */
export function createPersonalDataFilter(format: ResumeFormat): PersonalDataFilter {
  const forbidden = ([field]: readonly [PersonalDataField, RegExp]) =>
    !isFieldAllowed(format, field);
  const labeled = LABELED.filter(forbidden);
  const looseRules = LOOSE.filter(forbidden);
  const takesAge = !isFieldAllowed(format, 'age');
  const removed: RemovedData[] = [];

  return {
    removed,
    strip(text, { loose }) {
      const before = removed.length;
      let rest = text;
      for (const [field, pattern] of labeled) {
        rest = rest.replace(pattern, (match) => {
          removed.push({ field, text: match });
          return ' ';
        });
      }
      if (loose) {
        // Odd positions hold the separators.
        const pieces = rest.split(PIECE_SEPARATOR);
        const besidePersonal =
          removed.length > before || pieces.some((piece) => PERSONAL.test(piece.trim()));
        rest = pieces
          .map((piece, index) => {
            if (index % 2 === 1) return piece;
            const value = piece.trim();
            const isAge =
              takesAge && (index === 0 || besidePersonal) && BARE_AGE.test(value) && 'age';
            const field = isAge || looseRules.find(([, whole]) => whole.test(value))?.[0];
            if (!field) return piece;
            removed.push({ field, text: value });
            return ' ';
          })
          .join('');
      }
      return removed.length === before ? text : tidySeparators(rest);
    },
  };
}

/** "Brasileira, , Curitiba" → "Brasileira, Curitiba": the separators around what was cut out. */
function tidySeparators(text: string): string {
  return trimSeparators(
    text.replace(/([|·•,;/])(?:\s*[|·•,;/])+/gu, '$1').replace(/\s+(?=[,;.]|\s)/g, ''),
  );
}
