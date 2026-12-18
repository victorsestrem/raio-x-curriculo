import { REPOSITORY_URL } from '../links';
import { ArrowRightIcon, LogoMark } from './icons';

const navLink =
  'inline-flex min-h-12 items-center gap-1 rounded-control px-3 text-sm text-soft no-underline hover:bg-ink/4 hover:text-ink';

/** Top bar. Not fixed, so it never eats the height of a phone in landscape. */
export function SiteHeader() {
  return (
    <header className="flex min-h-16 items-center justify-between gap-4 sm:min-h-[76px]">
      <a
        href={import.meta.env.BASE_URL}
        className="inline-flex min-h-12 items-center gap-2.5 text-base font-semibold tracking-[-0.015em] text-ink no-underline"
      >
        <LogoMark className="size-7" />
        Raio-X do Currículo
      </a>
      <nav aria-label="Principal" className="flex items-center gap-1">
        <a className={`${navLink} max-sm:hidden`} href="#como-funciona">
          Como funciona
        </a>
        <a className={`${navLink} max-sm:hidden`} href={REPOSITORY_URL} rel="noopener">
          GitHub
        </a>
        <a
          className={`${navLink} font-medium text-blue-strong hover:text-blue-strong`}
          href="#exemplo"
        >
          Ver exemplo
          <ArrowRightIcon className="size-3.5" />
        </a>
      </nav>
    </header>
  );
}
