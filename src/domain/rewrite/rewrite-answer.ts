import { z } from 'zod';

/** An AI answer is untrusted input: every size is capped, like a resume file is. */
export const ANSWER_LIMITS = {
  maxCharacters: 60_000,
  maxSentence: 600,
  maxSummary: 900,
  maxBullets: 80,
  maxQuestions: 10,
} as const;

const sentence = (max: number) => z.string().trim().max(max);

/**
 * What the AI must answer, in JSON: the new summary, each new bullet with the id of the one it
 * replaces, and questions about what the job asks for and the resume does not show.
 */
export const rewriteAnswerSchema = z.object({
  summary: sentence(ANSWER_LIMITS.maxSummary).default(''),
  bullets: z
    .array(z.object({ id: z.string().max(20), text: sentence(ANSWER_LIMITS.maxSentence) }))
    .max(ANSWER_LIMITS.maxBullets)
    .default([]),
  questions: z
    .array(sentence(ANSWER_LIMITS.maxSentence).min(1))
    .max(ANSWER_LIMITS.maxQuestions)
    .default([]),
});

export type RewriteAnswer = z.infer<typeof rewriteAnswerSchema>;

/**
 * Reads an answer, from an API or pasted from a chat. Chats wrap JSON in a code fence or in a
 * sentence; only the outermost `{…}` is read. Anything that is not a valid answer gives `undefined`.
 */
export function parseRewriteAnswer(raw: string): RewriteAnswer | undefined {
  if (raw.length > ANSWER_LIMITS.maxCharacters) return undefined;
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end < start) return undefined;
  let json: unknown;
  try {
    json = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return undefined;
  }
  const result = rewriteAnswerSchema.safeParse(json);
  return result.success ? result.data : undefined;
}
