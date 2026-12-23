import { z } from 'zod';
import { LlmError, type LlmConnector } from '../../application/ports/llm-provider';
import { createOpenRouterProvider, OPENROUTER_API } from './openrouter-provider';

/**
 * Sign-in with OpenRouter by OAuth PKCE (https://openrouter.ai/docs/use-cases/oauth-pkce): no app
 * to register and no secret of ours. The sign-in runs in a small window, so this page, and the
 * resume it holds in memory, stay as they are; the window comes back to this site, which hands the
 * code over on a `BroadcastChannel` and closes.
 */

const AUTH_URL = 'https://openrouter.ai/auth';
const CHANNEL = 'raio-x-openrouter-sign-in';
const STATE_PARAM = 's';
/** OpenRouter's codes expire 10 minutes after they are issued. */
const SIGN_IN_TIMEOUT_MS = 10 * 60_000;

export interface PkcePair {
  readonly verifier: string;
  readonly challenge: string;
}

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/u, '');
}

function randomText(crypto: Crypto, length: number): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(length)));
}

/** A verifier of 32 random bytes and its S256 challenge (RFC 7636, section 4). */
export async function createPkcePair(crypto: Crypto = globalThis.crypto): Promise<PkcePair> {
  const verifier = randomText(crypto, 32);
  return { verifier, challenge: await challengeFor(verifier, crypto) };
}

/** BASE64URL(SHA256(verifier)). */
export async function challengeFor(verifier: string, crypto: Crypto = globalThis.crypto) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

/**
 * The `state` rides inside the callback address (`?s=…`), because OpenRouter's guide only promises
 * to send `code` back; when it also returns `state`, that one is read too.
 */
export function signInUrl(callbackUrl: string, challenge: string, state: string): string {
  const back = new URL(callbackUrl);
  back.searchParams.set(STATE_PARAM, state);
  const url = new URL(AUTH_URL);
  url.search = new URLSearchParams({
    callback_url: back.href,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    state,
  }).toString();
  return url.href;
}

const keySchema = z.object({ key: z.string().min(1).max(500) });

/** Trades the code for the user's key. The verifier proves this page started the sign-in. */
export async function exchangeCode(
  code: string,
  verifier: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  let response: Response;
  try {
    response = await fetchImpl(`${OPENROUTER_API}/auth/keys`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: 'S256' }),
      referrerPolicy: 'no-referrer',
    });
  } catch (cause) {
    throw new LlmError('unavailable', { cause });
  }
  if (response.status === 400 || response.status === 403) throw new LlmError('denied');
  const parsed = keySchema.safeParse(await response.json().catch(() => undefined));
  if (!response.ok || !parsed.success) throw new LlmError('unavailable');
  return parsed.data.key;
}

/** The sign-in window, as far as this page needs to drive it. */
export interface SignInWindow {
  navigate(url: string): void;
  close(): void;
}

export interface SignInEnvironment {
  readonly callbackUrl: string;
  readonly crypto?: Crypto;
  readonly fetch?: typeof fetch;
  /** Opens an empty window, right in the click; `null` when the browser blocked it. */
  open(): SignInWindow | null;
  /** Resolves with the code the callback page received for this `state`. */
  waitForCode(state: string, signal: AbortSignal): Promise<string>;
}

/** Adapter: signs in to OpenRouter and gives back a provider with the user's key, kept in memory. */
export function createOpenRouterConnector(environment: SignInEnvironment): LlmConnector {
  return {
    name: 'OpenRouter',
    async connect(signal) {
      // Before any `await`, or the browser no longer sees a click and blocks the window.
      const window = environment.open();
      if (!window) throw new LlmError('popup-blocked');
      try {
        const crypto = environment.crypto ?? globalThis.crypto;
        const timeout = AbortSignal.timeout(SIGN_IN_TIMEOUT_MS);
        const waiting = signal ? AbortSignal.any([signal, timeout]) : timeout;
        const { verifier, challenge } = await createPkcePair(crypto);
        const state = randomText(crypto, 16);
        window.navigate(signInUrl(environment.callbackUrl, challenge, state));
        const code = await environment.waitForCode(state, waiting).catch((cause: unknown) => {
          throw new LlmError('cancelled', { cause });
        });
        const key = await exchangeCode(code, verifier, environment.fetch);
        return createOpenRouterProvider(key, environment.fetch);
      } finally {
        window.close();
      }
    },
  };
}

interface CallbackMessage {
  readonly state: string;
  readonly code: string;
}

/** The browser's side of the sign-in: a real window, and the channel the callback page posts to. */
export function browserSignInEnvironment(callbackUrl: string): SignInEnvironment {
  return {
    callbackUrl,
    open() {
      const opened = window.open('about:blank', 'openrouter-sign-in', 'popup,width=520,height=720');
      if (!opened) return null;
      // The sign-in page must not reach back to this one.
      opened.opener = null;
      return {
        navigate: (url) => opened.location.replace(url),
        close: () => {
          opened.close();
        },
      };
    },
    waitForCode: (state, signal) => waitForCallback(state, signal),
  };
}

/** Waits on the channel for the code of this sign-in; anything else posted there is ignored. */
export function waitForCallback(
  state: string,
  signal: AbortSignal,
  channelName = CHANNEL,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const channel = new BroadcastChannel(channelName);
    const stop = () => {
      channel.close();
      signal.removeEventListener('abort', abort);
    };
    const abort = () => {
      stop();
      reject(signal.reason as Error);
    };
    channel.onmessage = ({ data }: MessageEvent<Partial<CallbackMessage> | null>) => {
      // Another sign-in, from another tab, or something else entirely, is not this one.
      if (data?.state !== state || typeof data.code !== 'string') return;
      stop();
      resolve(data.code);
    };
    if (signal.aborted) abort();
    else signal.addEventListener('abort', abort);
  });
}

/**
 * The code and the state in the address OpenRouter sent the window back to. OpenRouter adds `code`
 * to the callback address; if it appends it with a second "?" (`?s=abc?code=xyz`), it is still read.
 */
export function readCallback(search: string): CallbackMessage | undefined {
  const query = new URLSearchParams(search);
  let state = query.get(STATE_PARAM) ?? query.get('state');
  let code = query.get('code');
  const [gluedState, gluedCode] = state?.split('?code=') ?? [];
  if (gluedState !== undefined && gluedCode !== undefined) [state, code] = [gluedState, gluedCode];
  return state && code ? { state, code } : undefined;
}

/**
 * Run first on every page load: when this is the window OpenRouter sent back with a code, hands the
 * code to the page that asked for it, takes it out of the address and closes. True when it did.
 */
export function relayOpenRouterCallback(): boolean {
  const callback = readCallback(window.location.search);
  if (!callback) return false;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage(callback);
  channel.close();
  window.history.replaceState(null, '', window.location.pathname);
  window.close();
  return true;
}
