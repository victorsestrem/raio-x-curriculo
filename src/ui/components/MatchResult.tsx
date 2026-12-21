import { useEffect, useRef, type ReactNode } from 'react';
import type {
  HighlightedLine,
  MatchReport,
  TermResult,
  TermStatus,
} from '../../application/match-resume-to-job';
import { IMPORTANCE_LABEL, SECTION_LABEL, scoreMessage } from '../match-messages';
import { labelClass } from './button-styles';

const cardClass = 'rounded-card border border-line bg-paper shadow-card';

/**
 * The result of "Ver meu raio-x": the score and the three lists. It sits under the form; the
 * highlighted resume (`HighlightedResume`) takes the place of the example card beside it.
 */
export function MatchSummary({ report }: { readonly report: MatchReport }) {
  const heading = useRef<HTMLHeadingElement>(null);

  // A new result takes the focus, so keyboard and screen reader users land on it.
  useEffect(() => {
    heading.current?.focus();
  }, [report]);

  return (
    <section
      aria-labelledby="match-title"
      className={`${cardClass} mt-[clamp(20px,2vw,24px)] grid scroll-mt-6 gap-6 p-[clamp(18px,2.2vw,28px)]`}
    >
      <div>
        <h2
          id="match-title"
          ref={heading}
          tabIndex={-1}
          className={`${labelClass} mb-3 focus:outline-none`}
        >
          Nota de aderência à vaga
          {/* Read with the title when the result takes the focus: "… à vaga (75 de 100)". */}
          <span className="sr-only"> ({report.score} de 100)</span>
        </h2>
        <ScoreBlock score={report.score} />
      </div>
      <TermList title="Tem" status="have" terms={report.terms} />
      <TermList title="Tem com outro nome" status="synonym" terms={report.terms} />
      <TermList title="Falta" status="missing" terms={report.terms} />
    </section>
  );
}

function ScoreBlock({ score }: { readonly score: number }) {
  return (
    <div>
      {/* The title already says the score to screen readers; this is the visual version. */}
      <p aria-hidden="true" className="flex items-baseline gap-1.5" data-testid="match-score">
        <span className="text-[clamp(44px,3vw_+_28px,56px)] leading-none font-semibold tracking-[-0.03em] text-ink tabular-nums">
          {score}
        </span>
        <span className="text-base text-faint">/100</span>
      </p>
      {/* An SVG attribute, not an inline style: the CSP allows styles from the site only. */}
      <svg
        aria-hidden="true"
        viewBox="0 0 100 6"
        preserveAspectRatio="none"
        className="mt-3 block h-1.5 w-full overflow-hidden rounded-full bg-line"
      >
        <rect width={score} height="6" className="fill-blue" />
      </svg>
      <p className="mt-3 text-[15px] text-ink">{scoreMessage(score)}</p>
      <p className="mt-1 text-[13px] leading-relaxed text-faint">
        Cada termo da vaga conta: obrigatório vale o dobro do diferencial, e o que você tem com
        outro nome vale metade. Sem IA: a conta é feita aqui, no seu navegador.
      </p>
    </div>
  );
}

const dotClass: Readonly<Record<TermStatus, string>> = {
  have: 'bg-blue-mark border-blue/40',
  synonym: 'bg-amber-hl border-amber/40',
  missing: 'bg-paper border-line-strong',
};

function TermList({
  title,
  status,
  terms,
}: {
  readonly title: string;
  readonly status: TermStatus;
  readonly terms: readonly TermResult[];
}) {
  const items = terms.filter((term) => term.status === status);
  const id = `terms-${status}`;
  return (
    <div className="border-t border-line pt-5">
      <h3 id={id} className={`${labelClass} mb-2.5 flex items-center gap-2`}>
        <i aria-hidden="true" className={`size-2.5 rounded-[3px] border ${dotClass[status]}`} />
        {title} <span className="text-placeholder tabular-nums">· {items.length}</span>
      </h3>
      {items.length === 0 ? (
        <p className="text-sm text-faint">Nenhum termo aqui.</p>
      ) : (
        <ul aria-labelledby={id} className="grid gap-1.5">
          {items.map((term) => (
            <li key={term.id} className="flex flex-wrap items-baseline gap-x-2 text-sm text-ink">
              <span className="font-medium break-words">{term.label}</span>
              {term.resumeLabel !== undefined && (
                <span className="text-soft">
                  no seu currículo: <span className="mark-amber text-ink">{term.resumeLabel}</span>
                </span>
              )}
              <span className="font-mono text-[11px] tracking-[0.06em] text-faint uppercase">
                {IMPORTANCE_LABEL[term.importance]}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const markClass = { have: 'mark-blue text-ink', synonym: 'mark-amber text-ink' } as const;

/** One line with its marks painted. Marks are in order and never overlap. */
function MarkedText({ line }: { readonly line: HighlightedLine }) {
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const mark of line.marks) {
    if (mark.start > cursor) parts.push(line.text.slice(cursor, mark.start));
    parts.push(
      <span key={mark.start} className={markClass[mark.status]}>
        {line.text.slice(mark.start, mark.end)}
      </span>,
    );
    cursor = mark.end;
  }
  if (cursor < line.text.length) parts.push(line.text.slice(cursor));
  return <>{parts}</>;
}

/**
 * The user's own resume, as read, in the place of the example. With a job to compare (`compared`),
 * its terms are marked and the legend explains the colors; before that, it is plain text.
 * Not sticky: a real resume is often taller than the screen, and its end must stay reachable.
 */
export function HighlightedResume({
  lines,
  compared,
}: {
  readonly lines: readonly HighlightedLine[];
  readonly compared: boolean;
}) {
  return (
    <aside
      // Same anchor as the example it replaces, so the header's "Ver exemplo" still lands here.
      id="exemplo"
      aria-label={
        compared ? 'Seu currículo, com os termos da vaga marcados' : 'Seu currículo, como foi lido'
      }
      className={`${cardClass} p-[clamp(20px,2.4vw,32px)] text-[13.5px] leading-[1.65] text-soft`}
    >
      {/* The whole resume, never a box with its own scroll: nothing is hidden below a fold. */}
      <div>
        {lines.map((line, index) => {
          const previous = lines[index - 1];
          const startsSection = line.section !== 'basics' && previous?.section !== line.section;
          const isName = index === 0 && line.section === 'basics';
          return (
            <div key={index}>
              {startsSection && (
                <p className="mt-5 mb-1.5 text-[11px] font-medium tracking-[.1em] text-faint uppercase">
                  {SECTION_LABEL[line.section]}
                </p>
              )}
              <p
                className={
                  isName ? 'text-lg font-semibold tracking-[-0.015em] text-ink' : 'mb-1 break-words'
                }
              >
                <MarkedText line={line} />
              </p>
            </div>
          );
        })}
      </div>
      {compared && (
        <p className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5 border-t border-line pt-4 text-[13px] text-faint">
          <span>
            <i className="mr-2 inline-block h-1.5 w-4 rounded-[2px] bg-blue-mark align-middle" />a
            vaga pede, você tem
          </span>
          <span>
            <i className="mr-2 inline-block h-1.5 w-4 rounded-[2px] bg-amber-hl align-middle" />
            tem com outro nome
          </span>
        </p>
      )}
    </aside>
  );
}
