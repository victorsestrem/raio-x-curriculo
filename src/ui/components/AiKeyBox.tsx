import { buttonClass, controlHeight, fieldClass, labelClass } from './button-styles';

/** Optional AI step. The key is typed here and never leaves the browser (phase 6 wires it). */
export function AiKeyBox() {
  return (
    <div>
      <p className={`${labelClass} flex items-center gap-2`}>
        Melhorar com IA{' '}
        <small className="text-xs font-normal tracking-normal normal-case">opcional</small>
      </p>
      <div className="flex gap-2 max-sm:flex-col">
        <label className="visually-hidden" htmlFor="api-key">
          Cole sua chave
        </label>
        {/* Masked like a password, but it is an API key, not a login. Browsers ignore
            autocomplete="off" on password fields and could fill a saved password in here, which
            would then go to the AI provider; "new-password" stops that (MDN, "Turning off form
            autocompletion"). */}
        <input
          id="api-key"
          name="apiKey"
          type="password"
          placeholder="cole sua chave"
          autoComplete="new-password"
          enterKeyHint="done"
          spellCheck={false}
          className={`${fieldClass} ${controlHeight} min-w-0 flex-1`}
        />
        <button type="button" className={buttonClass('ghost')}>
          Conectar
        </button>
      </div>
      <p className="mt-1.5 text-[13px] text-faint">A chave fica só no seu navegador.</p>
    </div>
  );
}
