import { z } from 'zod';

/**
 * The two resume conventions the app supports.
 * BR follows Brazilian hiring practice; US follows American practice.
 * Sources and reasoning: ESCOPO.md, section 6.
 */
export const RESUME_FORMATS = ['BR', 'US'] as const;

export const resumeFormatSchema = z.enum(RESUME_FORMATS);

export type ResumeFormat = z.infer<typeof resumeFormatSchema>;

export const DEFAULT_RESUME_FORMAT: ResumeFormat = 'BR';

/** Personal data a recruiter may ask about but that some conventions say to leave out. */
export type PersonalDataField =
  'photo' | 'age' | 'birthDate' | 'maritalStatus' | 'nationalId' | 'taxId';

export interface ResumeFormatRules {
  /** Language of section headings in the generated resume ("Experiência" vs "Experience"). */
  readonly headingLanguage: 'pt-BR' | 'en-US';
  readonly pageSize: 'A4' | 'LETTER';
  /** `ifRequested`: include only when the job description asks for it. */
  readonly photo: 'never' | 'ifRequested';
  /** Fields that must never appear on a resume in this format. */
  readonly forbiddenFields: readonly PersonalDataField[];
}

const RULES: Readonly<Record<ResumeFormat, ResumeFormatRules>> = {
  // Brazil: no national ID (RG) or tax ID (CPF); photo only if the job asks for it.
  BR: {
    headingLanguage: 'pt-BR',
    pageSize: 'A4',
    photo: 'ifRequested',
    forbiddenFields: ['nationalId', 'taxId'],
  },
  // United States: no photo, age, date of birth or marital status (anti-discrimination practice).
  US: {
    headingLanguage: 'en-US',
    pageSize: 'LETTER',
    photo: 'never',
    forbiddenFields: ['photo', 'age', 'birthDate', 'maritalStatus', 'nationalId', 'taxId'],
  },
};

export function rulesFor(format: ResumeFormat): ResumeFormatRules {
  return RULES[format];
}

/**
 * Reads a format from untrusted input (a URL parameter, saved settings).
 * Accepts any casing and surrounding spaces; anything else falls back to the default.
 */
export function parseResumeFormat(input: unknown): ResumeFormat {
  const normalized = typeof input === 'string' ? input.trim().toUpperCase() : input;
  const result = resumeFormatSchema.safeParse(normalized);
  return result.success ? result.data : DEFAULT_RESUME_FORMAT;
}

/** Whether a personal data field may appear on a resume in the given format. */
export function isFieldAllowed(
  format: ResumeFormat,
  field: PersonalDataField,
  context: { readonly jobAsksForPhoto: boolean } = { jobAsksForPhoto: false },
): boolean {
  const rules = rulesFor(format);
  if (field === 'photo') {
    return rules.photo === 'ifRequested' && context.jobAsksForPhoto;
  }
  return !rules.forbiddenFields.includes(field);
}
