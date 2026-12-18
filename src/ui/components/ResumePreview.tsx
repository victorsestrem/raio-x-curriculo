const sectionTitle =
  'mt-[18px] mb-1.5 block text-[11px] font-bold tracking-[.12em] text-ink uppercase';
const hit = 'mark-blue text-ink';
const altHit = 'mark-amber text-ink';

/** A made-up resume with the job's terms highlighted: shows what the result will look like. */
export function ResumePreview() {
  return (
    <aside
      id="exemplo"
      aria-label="Exemplo de currículo inventado, com os termos da vaga marcados"
      className="max-w-[560px] split:sticky split:top-6 split:max-w-none"
    >
      <div className="relative overflow-hidden rounded-card bg-paper px-[18px] py-[22px] text-[13px] leading-[1.6] text-soft shadow-card md:px-[30px] md:py-8 [&_p+p]:mt-1.5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-linear-to-b from-transparent via-blue/10 via-70% to-blue/50 motion-safe:animate-sweep"
        />
        <strong className="block text-xl tracking-[-0.02em] text-ink">Marina Teles</strong>
        <p className="mt-0.5 text-faint">Analista de Dados · Porto Alegre, RS</p>

        <strong className={sectionTitle}>Experiência</strong>
        <p>
          <b className="text-ink">Analista de BI</b> · Distribuidora Pampa (inventada) · 03/2021 a
          08/2024
        </p>
        <p>
          Responsável pelos relatórios de vendas no <span className={hit}>Power BI</span> para a
          área comercial.
        </p>
        <p>
          Migração de 40 tabelas do Oracle para o BigQuery usando <span className={hit}>SQL</span>.
        </p>
        <p>
          Controle semanal de <span className={altHit}>indicadores</span> de estoque em{' '}
          <span className={hit}>Excel avançado</span>.
        </p>

        <strong className={sectionTitle}>Habilidades</strong>
        <p>
          <span className={altHit}>Painéis gerenciais</span> · <span className={hit}>SQL</span> ·{' '}
          <span className={altHit}>Banco Oracle</span> ·{' '}
          <span className={hit}>Inglês intermediário</span>
        </p>

        <strong className={sectionTitle}>Formação</strong>
        <p>Estatística · Universidade Federal (inventada) · 2020</p>
      </div>
      <p className="mt-3.5 flex flex-wrap gap-x-[18px] gap-y-2 text-[13px] text-faint">
        <span>
          <i className="mr-1.5 inline-block h-2 w-[18px] rounded-[2px] bg-blue-hl align-middle" />a
          vaga pede, você tem
        </span>
        <span>
          <i className="mr-1.5 inline-block h-2 w-[18px] rounded-[2px] bg-amber-hl align-middle" />
          tem com outro nome
        </span>
      </p>
    </aside>
  );
}
