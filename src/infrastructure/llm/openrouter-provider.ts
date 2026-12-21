import { z } from 'zod';
import {
  LlmError,
  type LlmErrorCode,
  type LlmProvider,
  type LlmRequest,
} from '../../application/ports/llm-provider';

export const OPENROUTER_API = 'https://openrouter.ai/api/v1';

/**
 * Free models only, and only those whose provider neither trains on nor keeps the text. Checked on
 * 2026-12-21 in each `:free` model's provider list on openrouter.ai: GLM 5.3, served by Decart, is
 * the one; Gemma 4 (Google AI Studio) keeps prompts for 55 days, so it is left out even though it
 * does not train on them. Every request also asks OpenRouter for providers that do not collect data
 * (`data_collection: 'deny'`), so if Decart's policy changes, OpenRouter refuses the request instead
 * of sending it. See docs/adr/0006-ai-rewrite.md.
 */
export const OPENROUTER_FREE_MODELS = ['z-ai/glm-5.3:free'] as const;

/** Free models can be slow and queue requests; past this the user is told and may try again. */
const TIMEOUT_MS = 90_000;
const MAX_ANSWER_TOKENS = 4_000;

const completionSchema = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1),
});

/** HTTP statuses OpenRouter documents, as what the user can do about them. */
function codeForStatus(status: number): LlmErrorCode {
  if (status === 401 || status === 403) return 'denied';
  if (status === 402) return 'no-credit';
  if (status === 404) return 'no-model';
  if (status === 408) return 'timeout';
  if (status === 429) return 'rate-limited';
  return 'unavailable';
}

/** Adapter: OpenRouter's chat completions, called from the browser with the user's own key. */
export function createOpenRouterProvider(
  key: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = TIMEOUT_MS,
): LlmProvider {
  return {
    name: 'OpenRouter',
    async complete(request: LlmRequest, signal?: AbortSignal) {
      const timeout = AbortSignal.timeout(timeoutMs);
      let response: Response;
      try {
        response = await fetchImpl(`${OPENROUTER_API}/chat/completions`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(body(request)),
          signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
          referrerPolicy: 'no-referrer',
        });
      } catch (cause) {
        throw new LlmError(
          signal?.aborted ? 'cancelled' : timeout.aborted ? 'timeout' : 'unavailable',
          { cause },
        );
      }
      if (!response.ok) throw new LlmError(codeForStatus(response.status));
      // A 200 can still carry an error from the model's provider instead of an answer.
      const parsed = completionSchema.safeParse(await response.json().catch(() => undefined));
      const content = parsed.success ? parsed.data.choices[0]?.message.content : undefined;
      if (content === undefined) throw new LlmError('unavailable');
      return content;
    },
  };
}

function body({ system, user, schema }: LlmRequest) {
  return {
    models: OPENROUTER_FREE_MODELS,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    response_format: {
      type: 'json_schema',
      json_schema: { name: schema.name, strict: true, schema: schema.schema },
    },
    provider: { data_collection: 'deny' },
    temperature: 0.2,
    max_tokens: MAX_ANSWER_TOKENS,
  };
}
