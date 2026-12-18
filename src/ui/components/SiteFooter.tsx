import { SESTREM_LABS_URL } from '../links';

export function SiteFooter() {
  return (
    <footer className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-line pt-4 pb-[max(32px,env(safe-area-inset-bottom))] text-[13px] text-faint">
      <p>Grátis e de código aberto. Funciona sem internet.</p>
      <p>
        Feito por{' '}
        <a className="inline-flex min-h-12 items-center" href={SESTREM_LABS_URL} rel="noopener">
          Sestrem Labs
        </a>
      </p>
    </footer>
  );
}
