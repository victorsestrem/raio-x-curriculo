import type { AtsReport, Finding } from '../../application/check-ats-readability';
import { atsLead, CHECK_TITLE, fixMessage, foundMessage, STATUS_LABEL } from '../ats-messages';
import { labelClass } from './button-styles';

/**
 * "Leitura pelo robô de RH": what an ATS may read wrong, how to fix it, and, folded away, what is
 * fine and what this kind of file does not let us check. No score here: the only score is the match.
 */
export function AtsCard({ report }: { readonly report: AtsReport }) {
  const { toFix, fine, notChecked } = report;
  return (
    <section
      aria-labelledby="ats-title"
      className="mt-[clamp(20px,2vw,24px)] scroll-mt-6 rounded-card border border-line bg-paper p-[clamp(18px,2.2vw,28px)] shadow-card"
    >
      <h2 id="ats-title" className={`${labelClass} mb-3`}>
        Leitura pelo robô de RH
      </h2>
      <p className="text-[15px] text-ink">{atsLead(report)}</p>
      <p className="mt-1 text-[13px] leading-relaxed text-faint">
        Cada robô lê de um jeito: isto é um aviso, não uma nota. A conferência é feita aqui, no seu
        navegador.
      </p>

      {toFix.length > 0 && (
        <ul aria-label="O que consertar" className="mt-5 grid gap-5 border-t border-line pt-5">
          {toFix.map((finding) => (
            <FindingToFix key={finding.check} finding={finding} />
          ))}
        </ul>
      )}
      <div className="mt-5 -mb-3 divide-y divide-line border-t border-line">
        <QuietList title="Sem problema" findings={fine} />
        <QuietList title="Não dá para conferir neste arquivo" findings={notChecked} />
      </div>
    </section>
  );
}

/** The status is a word; the color only repeats it. */
const tagClass = {
  problem: 'border-amber/40 bg-amber-bg text-amber',
  warning: 'border-line-strong bg-paper text-soft',
  ok: '',
  'not-applicable': '',
} as const satisfies Record<Finding['status'], string>;

function FindingToFix({ finding }: { readonly finding: Finding }) {
  const fix = fixMessage(finding);
  return (
    <li className="text-sm leading-relaxed text-soft">
      <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="font-medium text-ink">{CHECK_TITLE[finding.check]}</span>
        <span
          className={`rounded-[4px] border px-1.5 py-0.5 font-mono text-[11px] leading-none tracking-[0.06em] uppercase ${tagClass[finding.status]}`}
        >
          {STATUS_LABEL[finding.status]}
        </span>
      </p>
      <p className="mt-1">{foundMessage(finding)}</p>
      <Quotes quotes={finding.quotes} />
      {fix && (
        <p className="mt-1">
          <strong className="font-medium text-ink">Como consertar:</strong> {fix}
        </p>
      )}
    </li>
  );
}

/** Stretches of the user's own resume. React escapes them, like all text from the file. */
function Quotes({ quotes }: { readonly quotes: readonly string[] | undefined }) {
  if (!quotes || quotes.length === 0) return null;
  return (
    <p className="mt-1 break-words text-faint">{quotes.map((quote) => `“${quote}”`).join(' · ')}</p>
  );
}

/** A folded list. Its title and how many there are stay in sight. */
function QuietList({
  title,
  findings,
}: {
  readonly title: string;
  readonly findings: readonly Finding[];
}) {
  if (findings.length === 0) return null;
  return (
    <details className="group">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-[13px] text-faint hover:text-ink [&::-webkit-details-marker]:hidden">
        <span>
          {title} <span className="tabular-nums">· {findings.length}</span>
        </span>
        <span
          aria-hidden="true"
          className="text-base leading-none transition-transform group-open:rotate-45 motion-reduce:transition-none"
        >
          +
        </span>
      </summary>
      <ul aria-label={title} className="grid gap-2 pb-4 text-[13px] leading-relaxed text-faint">
        {findings.map((finding) => (
          <li key={finding.check}>
            <span className="font-medium text-soft">{CHECK_TITLE[finding.check]}:</span>{' '}
            {foundMessage(finding)}
            <Quotes quotes={finding.quotes} />
          </li>
        ))}
      </ul>
    </details>
  );
}
