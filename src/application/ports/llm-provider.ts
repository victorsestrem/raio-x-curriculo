/**
 * Port: a large language model the user turned on with their own account. One adapter per
 * provider. The adapter only sends the request and hands back the text of the answer; what is
 * asked, and what an answer may say, are decided by the use case.
 */
export interface LlmProvider {
  /** Shown to the user: "OpenRouter". */
  readonly name: string;
  /**
   * Resolves with the answer's text, meant to be the JSON the schema describes.
   * Rejects with an `LlmError` when the reason is known.
   */
  complete(request: LlmRequest, signal?: AbortSignal): Promise<string>;
}

export interface LlmRequest {
  /** The rules: what the model may and may not do. */
  readonly system: string;
  /** The data: the resume without contact details and the job, as JSON. */
  readonly user: string;
  /** JSON Schema of the answer, for providers that can hold the model to it. */
  readonly schema: { readonly name: string; readonly schema: Readonly<Record<string, unknown>> };
}

/** Port: signs the user in to a provider and gives back a provider that uses their account. */
export interface LlmConnector {
  readonly name: string;
  /** Rejects with an `LlmError` (`cancelled`, `popup-blocked`, `denied`). */
  connect(signal?: AbortSignal): Promise<LlmProvider>;
}

export type LlmErrorCode =
  /** The user closed or cancelled the sign-in. */
  | 'cancelled'
  /** The browser did not let the sign-in window open. */
  | 'popup-blocked'
  /** The provider refused the sign-in or the key. */
  | 'denied'
  /** Too many requests: the free daily or per-minute limit was reached. */
  | 'rate-limited'
  /** No free model that keeps no data is available right now. */
  | 'no-model'
  /** The account owes credits: OpenRouter refuses even free models then. */
  | 'no-credit'
  /** The provider took longer than the time limit. */
  | 'timeout'
  /** No connection, or the provider failed. */
  | 'unavailable';

export class LlmError extends Error {
  override readonly name = 'LlmError';
  readonly code: LlmErrorCode;

  constructor(code: LlmErrorCode, options?: ErrorOptions) {
    super(`The AI request did not complete: ${code}`, options);
    this.code = code;
  }
}
