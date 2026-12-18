import { buttonClass, fieldClass } from './button-styles';

/** Optional AI step. The key is typed here and never leaves the browser (phase 6 wires it). */
export function AiKeyBox() {
  return (
    <div className="grid gap-2.5 rounded-field bg-bg p-4">
      <p className="flex items-center justify-between gap-2 text-[15px] font-semibold">
        Melhorar com IA <small className="text-[13px] font-normal text-faint">opcional</small>
      </p>
      <div className="flex gap-2 max-md:flex-col">
        <label className="visually-hidden" htmlFor="api-key">
          Cole sua chave
        </label>
        {/* Masked like a password, but it is an API key, not a login: autocomplete stays off
            so password managers do not offer to store or generate it. */}
        <input
          id="api-key"
          name="apiKey"
          type="password"
          placeholder="cole sua chave"
          autoComplete="off"
          enterKeyHint="done"
          spellCheck={false}
          className={`${fieldClass} min-w-0 flex-1 font-mono`}
        />
        <button type="button" className={buttonClass('ghost')}>
          Conectar
        </button>
      </div>
      <p className="text-[13px] text-faint">A chave fica só no seu navegador.</p>
    </div>
  );
}
