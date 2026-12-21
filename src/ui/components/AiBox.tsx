import { AI_ERRORS } from '../ai-messages';
import type { AiConnection } from '../use-ai-connection';
import { buttonClass, labelClass } from './button-styles';

/**
 * Optional AI step, in the entry form: sign in to OpenRouter with the user's own free account.
 * The key it gives back stays in the memory of this tab. The same markup is prerendered, so the
 * button is there before the script; it does nothing until the page is ready.
 */
export function AiBox({ connection }: { readonly connection: AiConnection }) {
  const { state } = connection;
  return (
    <div>
      <p className={`${labelClass} flex items-center gap-2`}>
        Melhorar com IA{' '}
        <small className="text-xs font-normal tracking-normal normal-case">opcional</small>
      </p>
      <div aria-live="polite">
        {state.status === 'on' ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="text-[15px] text-ink">Conectado à {state.name}.</p>
            <button type="button" onClick={connection.disconnect} className={buttonClass('ghost')}>
              Desconectar
            </button>
          </div>
        ) : state.status === 'connecting' ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="text-[15px] text-ink">Entre na sua conta na janela da OpenRouter…</p>
            <button type="button" onClick={connection.cancel} className={buttonClass('ghost')}>
              Cancelar
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={connection.connect}
            className={`${buttonClass('ghost')} max-sm:w-full`}
          >
            Conectar com a OpenRouter
          </button>
        )}
        {state.status === 'error' && (
          <p className="mt-2 text-sm leading-snug text-amber">{AI_ERRORS[state.error]}</p>
        )}
      </div>
      <p className="mt-1.5 text-[13px] leading-relaxed text-faint">
        Grátis, com a sua conta. Só usamos modelos grátis cujo provedor não guarda nem treina com o
        seu texto. Sem conta, use “Copiar o pedido” depois do raio-x.
      </p>
    </div>
  );
}
