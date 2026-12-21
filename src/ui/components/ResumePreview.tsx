import type { ReactNode } from 'react';

const hit = 'mark-blue text-ink';
const altHit = 'mark-amber text-ink';

function SheetSection({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="mt-5">
      <p className="mb-1.5 text-[11px] font-medium tracking-[.1em] text-faint uppercase">{title}</p>
      <div className="grid gap-1.5">{children}</div>
    </div>
  );
}

/**
 * A made-up resume with the job's terms highlighted: shows what the result will look like.
 * `labeled` writes "Exemplo" on it: once the user has chosen a file, a card with somebody's name
 * could be taken for what was read from it.
 */
export function ResumePreview({ labeled = false }: { readonly labeled?: boolean }) {
  return (
    <aside
      id="exemplo"
      aria-label="Exemplo de currículo inventado, com os termos da vaga marcados"
      className="lg:sticky lg:top-8"
    >
      {/* The text paints above the scanning beam, so the beam never cuts through words. */}
      <div className="relative overflow-hidden rounded-card border border-line bg-paper p-[clamp(20px,2.4vw,32px)] text-[13.5px] leading-[1.65] text-soft shadow-card [&>:not([aria-hidden])]:relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-10 h-10 border-b border-blue/40 bg-[linear-gradient(to_bottom,transparent,rgb(0_87_217/0.07))] [mask-image:linear-gradient(90deg,transparent,#000_18%,#000_82%,transparent)] motion-safe:animate-sweep motion-reduce:hidden"
        />
        {labeled && (
          <p className="mb-3 text-xs font-medium tracking-[0.08em] text-faint uppercase">
            Exemplo, com dados inventados
          </p>
        )}
        <p className="text-lg font-semibold tracking-[-0.015em] text-ink">Fulana de Tal</p>
        <p className="mt-0.5 text-faint">Analista de Dados · Porto Alegre, RS</p>

        <SheetSection title="Experiência">
          <p>
            <strong className="font-semibold text-ink">Analista de BI</strong>, Distribuidora Pampa
            (inventada), 03/2021 a 08/2024
          </p>
          <p>
            Responsável pelos relatórios de vendas no <span className={hit}>Power BI</span> para a
            área comercial.
          </p>
          <p>
            Migração de 40 tabelas do Oracle para o BigQuery usando <span className={hit}>SQL</span>
            .
          </p>
          <p>
            Controle semanal de <span className={altHit}>indicadores</span> de estoque em{' '}
            <span className={hit}>Excel avançado</span>.
          </p>
        </SheetSection>

        <SheetSection title="Habilidades">
          <p>
            <span className={altHit}>Painéis gerenciais</span>, <span className={hit}>SQL</span>,{' '}
            <span className={altHit}>Banco Oracle</span>,{' '}
            <span className={hit}>Inglês intermediário</span>
          </p>
        </SheetSection>

        <SheetSection title="Formação">
          <p>Estatística, Universidade Federal (inventada), 2020</p>
        </SheetSection>
        <p className="mt-7 flex flex-wrap gap-x-5 gap-y-1.5 border-t border-line pt-4 text-[13px] text-faint">
          <span>
            <i className="mr-2 inline-block h-1.5 w-4 rounded-[2px] bg-blue-mark align-middle" />a
            vaga pede, você tem
          </span>
          <span>
            <i className="mr-2 inline-block h-1.5 w-4 rounded-[2px] bg-amber-hl align-middle" />
            tem com outro nome
          </span>
        </p>
      </div>
    </aside>
  );
}
