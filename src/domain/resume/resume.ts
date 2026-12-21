import { z } from 'zod';

/**
 * The resume model, a subset of JSON Resume (schema 1.11.0, https://jsonresume.org/schema).
 * Field names match JSON Resume so the data can be exported to, and imported from, any tool that
 * speaks it. Only the fields this app reads or writes are modeled.
 *
 * Dates follow the JSON Resume convention: ISO 8601 `YYYY`, `YYYY-MM` or `YYYY-MM-DD`.
 * A missing `endDate` on a job or a course means "current".
 */

const text = z.string().trim().min(1);

export const isoDateSchema = z
  .string()
  .regex(
    /^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/,
    'Expected YYYY, YYYY-MM or YYYY-MM-DD',
  );

export type IsoDate = z.infer<typeof isoDateSchema>;

export const locationSchema = z.object({
  city: text.optional(),
  region: text.optional(),
  countryCode: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .optional(),
});

export const profileSchema = z.object({
  network: text,
  username: text.optional(),
  url: z.url().optional(),
});

export const basicsSchema = z.object({
  name: text.optional(),
  label: text.optional(),
  email: z.email().optional(),
  phone: text.optional(),
  url: z.url().optional(),
  /** One paragraph per line. */
  summary: text.optional(),
  location: locationSchema.optional(),
  profiles: z.array(profileSchema).default([]),
});

export const workSchema = z.object({
  name: text.optional(),
  position: text.optional(),
  location: text.optional(),
  startDate: isoDateSchema.optional(),
  endDate: isoDateSchema.optional(),
  /** The text above the first bullet, one paragraph per line. */
  summary: text.optional(),
  /** The bullets in order, with any paragraph written between or below them. */
  highlights: z.array(text).default([]),
});

export const educationSchema = z.object({
  institution: text.optional(),
  area: text.optional(),
  studyType: text.optional(),
  /**
   * Not in JSON Resume: the degree and the field exactly as written ("Técnico de Enfermagem").
   * Splitting them into `studyType` and `area` loses the word between them.
   */
  degree: text.optional(),
  startDate: isoDateSchema.optional(),
  endDate: isoDateSchema.optional(),
  /** Everything else written under the course: subjects, honors, thesis, city. */
  courses: z.array(text).optional(),
});

export const skillSchema = z.object({
  name: text,
  level: text.optional(),
  keywords: z.array(text).default([]),
});

export const languageSchema = z.object({
  language: text,
  fluency: text.optional(),
});

export const projectSchema = z.object({
  name: text,
  description: text.optional(),
  startDate: isoDateSchema.optional(),
  endDate: isoDateSchema.optional(),
  highlights: z.array(text).default([]),
});

export const certificateSchema = z.object({
  name: text,
  issuer: text.optional(),
  date: isoDateSchema.optional(),
});

export const resumeSchema = z.object({
  basics: basicsSchema.default({ profiles: [] }),
  work: z.array(workSchema).default([]),
  education: z.array(educationSchema).default([]),
  skills: z.array(skillSchema).default([]),
  languages: z.array(languageSchema).default([]),
  projects: z.array(projectSchema).default([]),
  certificates: z.array(certificateSchema).default([]),
});

export type Location = z.infer<typeof locationSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type Basics = z.infer<typeof basicsSchema>;
export type Work = z.infer<typeof workSchema>;
export type Education = z.infer<typeof educationSchema>;
export type Skill = z.infer<typeof skillSchema>;
export type Language = z.infer<typeof languageSchema>;
export type Project = z.infer<typeof projectSchema>;
export type Certificate = z.infer<typeof certificateSchema>;
export type Resume = z.infer<typeof resumeSchema>;

/**
 * Text the parser found but could not place in the model. It is kept, never dropped, so later
 * phases (ATS checks, rewrite) can still see it and the user can be told about it.
 */
export interface UnclassifiedBlock {
  /** The section heading as written in the resume, when the text sat under one. */
  readonly heading?: string;
  readonly lines: readonly string[];
}

/** What reading a resume produces: the structured model plus everything left over. */
export interface ParsedResume {
  readonly resume: Resume;
  readonly unclassified: readonly UnclassifiedBlock[];
}
