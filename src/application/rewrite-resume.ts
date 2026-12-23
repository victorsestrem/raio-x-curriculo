import type { ParsedResume } from '../domain/resume/resume';
import type { ResumeFormat } from '../domain/resume/resume-format';
import {
  collectFacts,
  findInventedTerms,
  type InventedKind,
  type InventedTerm,
  type SourceFacts,
} from '../domain/rewrite/invented-terms';
import { JOB_TEXT_MAX_CHARACTERS } from '../domain/matching/job-terms';
import { scrubJobText } from '../domain/rewrite/outgoing-text';
import { ANSWER_LIMITS, parseRewriteAnswer } from '../domain/rewrite/rewrite-answer';
import {
  applyRewrite,
  bulletPlaces,
  buildRewriteSource,
  guessName,
  isUsableName,
  itemsById,
  needsConfirmedName,
  originalSentences,
  resumeFacts,
  SUMMARY_ID,
  type RewriteSource,
} from '../domain/rewrite/rewrite-source';
import {
  LlmError,
  type LlmConnector,
  type LlmErrorCode,
  type LlmRequest,
} from './ports/llm-provider';

export type { InventedKind, InventedTerm, LlmErrorCode };
export { guessName, isUsableName, needsConfirmedName };

/** What is asked of the AI, built once per resume and job. */
export interface RewritePrompt {
  readonly request: LlmRequest;
  /** Ready to paste into any chat: the rules, the data and the shape of the answer. */
  readonly copyText: string;
  readonly source: RewriteSource;
  readonly originals: ReadonlyMap<string, string>;
  /** For each bullet, the job it belongs to, as the screen shows it. */
  readonly places: ReadonlyMap<string, string>;
  /** What the resume says, to check new sentences against; never sent. */
  readonly facts: SourceFacts;
}

/** One new sentence, beside the one it replaces. */
export interface Suggestion {
  readonly id: string;
  readonly kind: 'summary' | 'bullet';
  /** For a bullet: the job it belongs to ("Analista de BI · Mercado Exemplo"). */
  readonly where?: string;
  /** Empty for a summary the resume did not have. */
  readonly before: string;
  readonly after: string;
  /** Numbers and names of `after` that the resume does not have. */
  readonly invented: readonly InventedTerm[];
}

export interface Rewrite {
  readonly suggestions: readonly Suggestion[];
  /** What the job asks for and the resume does not show, as questions to the person. */
  readonly questions: readonly string[];
}

export type RewriteErrorCode = LlmErrorCode | 'bad-answer';

export type RewriteOutcome =
  | { readonly ok: true; readonly rewrite: Rewrite }
  | { readonly ok: false; readonly error: RewriteErrorCode };

export type RewriteWithAi = (
  prompt: RewritePrompt,
  signal?: AbortSignal,
) => Promise<RewriteOutcome>;

export type ConnectOutcome =
  | { readonly ok: true; readonly name: string; readonly rewrite: RewriteWithAi }
  | { readonly ok: false; readonly error: LlmErrorCode };

export type ConnectAi = (signal?: AbortSignal) => Promise<ConnectOutcome>;

const RULES = `You improve a resume for one job. You only reword what the resume already says.

Rules:
1. Never add a fact that is not in the resume: no number, percentage, date, company, tool, skill,
   certification, title or result. If a bullet has no result, do not make one up.
2. Rewrite each bullet as action verb + what was done + result, when the resume gives the result.
   At most 220 characters. Keep its "id". Leave out a bullet you cannot improve.
3. Write a summary of at most 3 lines (350 characters) for this job, with facts from the resume only.
4. When the job asks for something the resume does not show, do not write it in: ask the person a
   short question about it instead (at most ${String(ANSWER_LIMITS.maxQuestions)} questions).
5. Write in the language the resume is written in. Contact details were removed on purpose.
6. Answer with JSON only, in this shape:
{"summary": "…", "bullets": [{"id": "w0.0", "text": "…"}], "questions": ["…"]}`;

/** The answer's JSON Schema, strict: every field required and nothing else allowed. */
const ANSWER_SCHEMA = {
  name: 'resume_rewrite',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['summary', 'bullets', 'questions'],
    properties: {
      summary: { type: 'string' },
      bullets: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['id', 'text'],
          properties: { id: { type: 'string' }, text: { type: 'string' } },
        },
      },
      questions: { type: 'array', items: { type: 'string' } },
    },
  },
} as const;

/**
 * Use case: what to ask the AI about this resume and this job. The resume goes without its name,
 * contact details and personal data (`buildRewriteSource`); the job goes without what reaches
 * someone. When the reader found no name, the person's confirmed name is what is cut: without it
 * nothing is prepared, so a name is never sent by mistake. The name itself is never sent.
 */
export function prepareRewrite(
  parsed: ParsedResume,
  jobText: string,
  format: ResumeFormat,
  confirmedName?: string,
): RewritePrompt {
  const name = confirmedName?.trim();
  if (needsConfirmedName(parsed) && !isUsableName(name)) {
    throw new Error('The reader found no name: confirm one before preparing the request');
  }
  const source = buildRewriteSource(parsed, name);
  // The job goes through the same sweep, cut to the size the match accepts.
  const job = scrubJobText(jobText.slice(0, JOB_TEXT_MAX_CHARACTERS));
  const user = JSON.stringify({ format, job, resume: source }, null, 1);
  return {
    request: { system: RULES, user, schema: ANSWER_SCHEMA },
    copyText: `${RULES}\n\nResume and job (JSON):\n${user}\n`,
    source,
    originals: originalSentences(parsed),
    places: bulletPlaces(parsed, format),
    facts: collectFacts(resumeFacts(parsed)),
  };
}

/**
 * Use case: read an answer (from a provider, or pasted back from a chat) into suggestions. Only
 * sentences the resume has can be replaced; each new one is checked against the resume for numbers
 * and names it does not have, with no AI.
 */
export function readRewriteAnswer(prompt: RewritePrompt, raw: string): RewriteOutcome {
  const answer = parseRewriteAnswer(raw);
  if (!answer) return { ok: false, error: 'bad-answer' };
  const items = itemsById(prompt.source);
  const seen = new Set<string>();
  const suggestion = (id: string, after: string): Suggestion[] => {
    const before = prompt.originals.get(id) ?? '';
    if (seen.has(id) || after === '' || after === before.trim()) return [];
    seen.add(id);
    const kind = id === SUMMARY_ID ? 'summary' : 'bullet';
    const job = prompt.places.get(id);
    return [
      {
        id,
        kind,
        ...(job && { where: job }),
        before,
        after,
        invented: findInventedTerms(after, prompt.facts),
      },
    ];
  };
  return {
    ok: true,
    rewrite: {
      suggestions: [
        ...suggestion(SUMMARY_ID, answer.summary),
        ...answer.bullets
          .filter(({ id }) => id !== SUMMARY_ID && items.has(id))
          .flatMap(({ id, text }) => suggestion(id, text)),
      ],
      questions: answer.questions,
    },
  };
}

/** Use case: the resume to download and score, with the sentences the user accepted. */
export function acceptSuggestions(
  parsed: ParsedResume,
  accepted: readonly Suggestion[],
): ParsedResume {
  return applyRewrite(parsed, new Map(accepted.map(({ id, after }) => [id, after])));
}

/**
 * Use case: sign in to a provider. The key it gives back lives only in the returned function, in
 * the memory of this tab: closing or reloading the page forgets it.
 */
export function createConnectAi(
  connector: LlmConnector,
  /** Told what went wrong, for debugging. */
  onUnexpectedError: (error: unknown) => void = () => undefined,
): ConnectAi {
  return async (signal) => {
    try {
      const provider = await connector.connect(signal);
      const rewrite: RewriteWithAi = async (prompt, requestSignal) => {
        try {
          return readRewriteAnswer(prompt, await provider.complete(prompt.request, requestSignal));
        } catch (error) {
          return { ok: false, error: errorCode(error, onUnexpectedError) };
        }
      };
      return { ok: true, name: provider.name, rewrite };
    } catch (error) {
      return { ok: false, error: errorCode(error, onUnexpectedError) };
    }
  };
}

function errorCode(error: unknown, onUnexpectedError: (error: unknown) => void): LlmErrorCode {
  if (error instanceof LlmError) return error.code;
  onUnexpectedError(error);
  return 'unavailable';
}
