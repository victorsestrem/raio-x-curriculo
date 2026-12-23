import { useCallback, useRef, useState } from 'react';
import type { ConnectAi, LlmErrorCode, RewriteWithAi } from '../application/rewrite-resume';

export type AiConnectionState =
  | { readonly status: 'off' }
  | { readonly status: 'connecting' }
  | { readonly status: 'on'; readonly name: string; readonly rewrite: RewriteWithAi }
  | { readonly status: 'error'; readonly error: LlmErrorCode };

export interface AiConnection {
  readonly state: AiConnectionState;
  readonly connect: () => void;
  readonly cancel: () => void;
  readonly disconnect: () => void;
}

/**
 * The AI sign-in, held in React state: the key lives inside `rewrite`, in this tab's memory only,
 * and is forgotten on "Desconectar", on reload and when the tab closes.
 */
export function useAiConnection(connectAi: ConnectAi | undefined): AiConnection {
  const [state, setState] = useState<AiConnectionState>({ status: 'off' });
  const pending = useRef<AbortController>(undefined);

  const connect = useCallback(() => {
    if (!connectAi) return;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setState({ status: 'connecting' });
    // Called right in the click: the sign-in window must open before anything is awaited.
    void connectAi(controller.signal).then((outcome) => {
      if (pending.current !== controller) return;
      pending.current = undefined;
      if (outcome.ok) setState({ status: 'on', name: outcome.name, rewrite: outcome.rewrite });
      else if (outcome.error === 'cancelled') setState({ status: 'off' });
      else setState({ status: 'error', error: outcome.error });
    });
  }, [connectAi]);

  const cancel = useCallback(() => {
    pending.current?.abort();
    pending.current = undefined;
    setState({ status: 'off' });
  }, []);

  return { state, connect, cancel, disconnect: cancel };
}
