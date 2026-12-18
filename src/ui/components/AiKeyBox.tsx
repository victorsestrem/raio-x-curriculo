import { buttonClass, fieldClass } from './button-styles';

/** Optional AI step. The key is typed here and never leaves the browser (phase 6 wires it). */
export function AiKeyBox() {
  return (
    <div>
      <p className="mb-2.5 flex items-center gap-2 text-sm font-medium">
        Melhorar com IA{' '}
        <small className="rounded-full bg-ink/5 px-2 py-px text-xs font-normal text-faint">opcional</small>
      </p>
      <div className="flex gap-2 max-sm:flex-col">
        <label className="visually-hidden" htmlFor="api-key">
          Cole sua chave
        </label>
        {/* Masked like a password, but it is an API key, not a login: autocomplete stays off
            so the browser does not offer to save it as a password. */}
        <input
          id="api-key"
          name="apiKey"
          type="password"
          placeholder="cole sua chave"
          autoComplete="off"
          enterKeyHint="done"
          spellCheck={false}
          className={`${fieldClass} min-h-12 min-w-0 flex-1`}
        />
        <button type="button" className={buttonClass('ghost')}>
          Conectar
        </button>
      </div>
      <p className="mt-2 text-[13px] text-faint">A chave fica só no seu navegador.</p>
    </div>
  );
}
