import { describe, expect, it } from 'vitest';
import { LlmError, type LlmRequest } from '../../application/ports/llm-provider';
import { createOpenRouterProvider, OPENROUTER_FREE_MODELS } from './openrouter-provider';
import {
  challengeFor,
  createOpenRouterConnector,
  createPkcePair,
  exchangeCode,
  readCallback,
  signInUrl,
  waitForCallback,
  type SignInEnvironment,
} from './openrouter-sign-in';

interface Sent {
  readonly url: string;
  readonly init: RequestInit;
}

/** A fetch that never goes to the network: each URL gets the answer the test set for it. */
function fakeFetch(answers: Record<string, () => Response>) {
  const sent: Sent[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = input instanceof Request ? input.url : String(input);
    sent.push({ url, init });
    const answer = answers[url];
    if (!answer) throw new TypeError('Failed to fetch');
    return Promise.resolve(answer());
  }) as typeof fetch;
  return { fetchImpl, sent };
}
const json =
  (body: unknown, status = 200) =>
  () =>
    Response.json(body, { status });
const bodyOf = (sent: Sent | undefined): unknown => JSON.parse(String(sent?.init.body));

const KEYS_URL = 'https://openrouter.ai/api/v1/auth/keys';
const CHAT_URL = 'https://openrouter.ai/api/v1/chat/completions';
const REQUEST: LlmRequest = {
  system: 'Regras',
  user: '{"resume": {}}',
  schema: { name: 'resume_rewrite', schema: { type: 'object' } },
};

describe('PKCE', () => {
  it('derives the challenge from the verifier as RFC 7636 does (appendix B)', async () => {
    expect(await challengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });

  it('makes a new verifier each time, of 43 URL-safe characters', async () => {
    const [one, two] = await Promise.all([createPkcePair(), createPkcePair()]);
    expect(one.verifier).toMatch(/^[\w-]{43}$/);
    expect(one.verifier).not.toBe(two.verifier);
    expect(one.challenge).toBe(await challengeFor(one.verifier));
  });

  it('builds the sign-in address, with the state inside the callback address too', () => {
    const url = new URL(signInUrl('https://example.test/app/', 'challenge', 'state-1'));
    expect(url.origin + url.pathname).toBe('https://openrouter.ai/auth');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      callback_url: 'https://example.test/app/?s=state-1',
      code_challenge: 'challenge',
      code_challenge_method: 'S256',
      state: 'state-1',
    });
  });
});

describe('exchangeCode', () => {
  it('trades the code and the verifier for the key', async () => {
    const { fetchImpl, sent } = fakeFetch({ [KEYS_URL]: json({ key: 'sk-or-test' }) });
    expect(await exchangeCode('code-1', 'verifier-1', fetchImpl)).toBe('sk-or-test');
    expect(sent[0]?.init.method).toBe('POST');
    expect(bodyOf(sent[0])).toEqual({
      code: 'code-1',
      code_verifier: 'verifier-1',
      code_challenge_method: 'S256',
    });
  });

  it('tells a refused code from a failure', async () => {
    const refused = fakeFetch({ [KEYS_URL]: json({ error: 'invalid' }, 403) });
    await expect(exchangeCode('x', 'y', refused.fetchImpl)).rejects.toMatchObject({
      code: 'denied',
    });
    const offline = fakeFetch({});
    await expect(exchangeCode('x', 'y', offline.fetchImpl)).rejects.toMatchObject({
      code: 'unavailable',
    });
    const odd = fakeFetch({ [KEYS_URL]: json({ nothing: true }) });
    await expect(exchangeCode('x', 'y', odd.fetchImpl)).rejects.toMatchObject({
      code: 'unavailable',
    });
  });
});

describe('createOpenRouterConnector', () => {
  function environment(
    fetchImpl: typeof fetch,
    code: () => Promise<string>,
    opened = true,
  ): SignInEnvironment & { readonly visited: string[]; closed: number } {
    const visited: string[] = [];
    const env = {
      callbackUrl: 'https://example.test/app/',
      fetch: fetchImpl,
      visited,
      closed: 0,
      open: () =>
        opened
          ? {
              navigate: (url: string) => visited.push(url),
              close: () => {
                env.closed += 1;
              },
            }
          : null,
      waitForCode: (state: string) => {
        const back = new URL(new URL(visited[0] ?? '').searchParams.get('callback_url') ?? '');
        expect(back.searchParams.get('s')).toBe(state);
        return code();
      },
    };
    return env;
  }

  it('signs in, then sends requests with the key to free models that keep no data', async () => {
    const { fetchImpl, sent } = fakeFetch({
      [KEYS_URL]: json({ key: 'sk-or-test' }),
      [CHAT_URL]: json({ choices: [{ message: { content: '{"summary": "ok"}' } }] }),
    });
    const env = environment(fetchImpl, () => Promise.resolve('code-1'));
    const provider = await createOpenRouterConnector(env).connect();
    expect(env.closed).toBe(1);
    expect(await provider.complete(REQUEST)).toBe('{"summary": "ok"}');

    const chat = sent.find((request) => request.url === CHAT_URL);
    expect(new Headers(chat?.init.headers).get('Authorization')).toBe('Bearer sk-or-test');
    expect(bodyOf(chat)).toMatchObject({
      models: [...OPENROUTER_FREE_MODELS],
      provider: { data_collection: 'deny' },
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'resume_rewrite', strict: true },
      },
      messages: [
        { role: 'system', content: 'Regras' },
        { role: 'user', content: '{"resume": {}}' },
      ],
    });
  });

  it('says when the window was blocked, or the sign-in was left, and closes the window', async () => {
    const { fetchImpl } = fakeFetch({});
    const blocked = environment(fetchImpl, () => Promise.resolve('x'), false);
    await expect(createOpenRouterConnector(blocked).connect()).rejects.toMatchObject({
      code: 'popup-blocked',
    });
    const left = environment(fetchImpl, () => Promise.reject(new Error('aborted')));
    await expect(createOpenRouterConnector(left).connect()).rejects.toMatchObject({
      code: 'cancelled',
    });
    expect(left.closed).toBe(1);
  });
});

describe('createOpenRouterProvider', () => {
  it('uses free models only', () => {
    for (const model of OPENROUTER_FREE_MODELS) expect(model).toMatch(/:free$/);
  });

  it.each([
    [401, 'denied'],
    [402, 'no-credit'],
    [404, 'no-model'],
    [408, 'timeout'],
    [429, 'rate-limited'],
    [502, 'unavailable'],
  ])('turns status %i into %s', async (status, code) => {
    const { fetchImpl } = fakeFetch({ [CHAT_URL]: json({ error: { code: status } }, status) });
    await expect(createOpenRouterProvider('k', fetchImpl).complete(REQUEST)).rejects.toEqual(
      new LlmError(code as LlmError['code']),
    );
  });

  it('treats a 200 with no answer, a dropped connection and a slow model as errors', async () => {
    const empty = fakeFetch({ [CHAT_URL]: json({ error: { message: 'provider failed' } }) });
    await expect(
      createOpenRouterProvider('k', empty.fetchImpl).complete(REQUEST),
    ).rejects.toMatchObject({ code: 'unavailable' });

    const offline = fakeFetch({});
    await expect(
      createOpenRouterProvider('k', offline.fetchImpl).complete(REQUEST),
    ).rejects.toMatchObject({ code: 'unavailable' });

    const slow = ((_input: RequestInfo | URL, init: RequestInit = {}) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => {
          reject(new DOMException('aborted', 'AbortError'));
        });
      })) as typeof fetch;
    await expect(createOpenRouterProvider('k', slow, 10).complete(REQUEST)).rejects.toMatchObject({
      code: 'timeout',
    });

    const stopped = new AbortController();
    const waiting = createOpenRouterProvider('k', slow).complete(REQUEST, stopped.signal);
    stopped.abort();
    await expect(waiting).rejects.toMatchObject({ code: 'cancelled' });
  });
});

describe('the way back from OpenRouter', () => {
  it('reads the code, and the state from the callback address, even if OpenRouter sends none', () => {
    expect(readCallback('?s=state-1&code=code-1')).toEqual({ state: 'state-1', code: 'code-1' });
    expect(readCallback('?code=code-1&state=state-1')).toEqual({
      state: 'state-1',
      code: 'code-1',
    });
    expect(readCallback('?s=state-1?code=code-1')).toEqual({ state: 'state-1', code: 'code-1' });
    expect(readCallback('?s=state-1')).toBeUndefined();
    expect(readCallback('?code=code-1')).toBeUndefined();
    expect(readCallback('')).toBeUndefined();
  });

  it('takes only the code of this sign-in from the channel', async () => {
    const name = 'test-sign-in';
    const waiting = waitForCallback('state-1', new AbortController().signal, name);
    const post = new BroadcastChannel(name);
    for (const message of [
      null,
      { code: 'no-state' },
      { state: 'other', code: 'other-tab' },
      { state: 'state-1', code: 42 },
      { state: 'state-1', code: 'code-1' },
    ]) {
      post.postMessage(message);
    }
    expect(await waiting).toBe('code-1');
    post.close();
  });

  it('stops waiting when the sign-in is cancelled', async () => {
    const stopped = new AbortController();
    const waiting = waitForCallback('state-1', stopped.signal, 'test-cancel');
    stopped.abort(new Error('cancelled'));
    await expect(waiting).rejects.toThrow('cancelled');
    const early = new AbortController();
    early.abort(new Error('already'));
    await expect(waitForCallback('state-1', early.signal, 'test-early')).rejects.toThrow('already');
  });
});
