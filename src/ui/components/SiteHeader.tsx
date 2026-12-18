import { REPOSITORY_URL } from '../links';
import { buttonClass } from './button-styles';
import { LogoMark } from './icons';

const navLink =
  'inline-flex min-h-12 items-center rounded-full px-3.5 text-sm text-soft no-underline hover:bg-gray-bg hover:text-ink max-md:hidden';

export function SiteHeader() {
  return (
    <header className="flex min-h-[72px] items-center justify-between gap-4">
      <a
        href={import.meta.env.BASE_URL}
        className="flex min-h-12 items-center gap-2.5 text-[17px] font-bold tracking-[-0.02em] text-ink no-underline"
      >
        <LogoMark className="size-[30px]" />
        Raio-X do Currículo
      </a>
      <nav aria-label="Principal" className="flex items-center gap-1.5">
        <a className={navLink} href="#como-funciona">
          Como funciona
        </a>
        <a className={navLink} href={REPOSITORY_URL} rel="noopener">
          GitHub
        </a>
        <a className={buttonClass('ghost')} href="#exemplo">
          Ver exemplo
        </a>
      </nav>
    </header>
  );
}
