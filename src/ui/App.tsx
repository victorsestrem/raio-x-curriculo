import { lazy, Suspense, useMemo, useState } from 'react';
import { checkAtsReadability } from '../application/check-ats-readability';
import type { ExportResume } from '../application/export-resume';
import { listResumeLines, type MatchReport } from '../application/match-resume-to-job';
import type { ParsedResume, ParseResume, ParseResumeResult } from '../application/parse-resume';
import type { ConnectAi } from '../application/rewrite-resume';
import { getResumeFormatChoice, type ResumeFormat } from '../application/resume-formats';
import { atsNote } from './ats-messages';
import { AtsCard } from './components/AtsCard';
import { EntryForm } from './components/EntryForm';
import { DownloadUnavailable } from './components/DownloadUnavailable';
import { FeatureList } from './components/FeatureList';
import { HighlightedResume, MatchSummary } from './components/MatchResult';
import { ResumePreview } from './components/ResumePreview';
import { RewriteCard } from './components/RewriteCard';
import { SiteFooter } from './components/SiteFooter';
import { SiteHeader } from './components/SiteHeader';
import { useAiConnection } from './use-ai-connection';

// Only useful after a resume is read, so the entry page does not carry it. If it does not load (the
// connection dropped, or a new version was published), the rest of the page keeps working.
const DownloadCard = lazy(async () => {
  try {
    return { default: (await import('./components/DownloadCard')).DownloadCard };
  } catch {
    return { default: DownloadUnavailable };
  }
});

// Phones in landscape and other short screens: a smaller hero so the form starts sooner.
const shortScreen = '[@media(max-height:500px)_and_(max-width:1023px)]';

interface AppProps {
  /** Wired in `main.tsx` (the composition root). Absent when the page is prerendered at build time. */
  readonly parseResume?: ParseResume;
  readonly exportResume?: ExportResume;
  readonly connectAi?: ConnectAi;
}

/** One result of "Ver meu raio-x": a new one starts a new rewrite. */
interface Comparison {
  readonly report: MatchReport;
  readonly jobText: string;
  readonly run: number;
}

export function App({ parseResume, exportResume, connectAi }: AppProps) {
  const [format, setFormat] = useState<ResumeFormat>();
  const formatChoice = getResumeFormatChoice(format);
  const [comparison, setComparison] = useState<Comparison>();
  const report = comparison?.report;
  // The resume with the sentences accepted in the rewrite, for the download.
  const [edited, setEdited] = useState<ParsedResume>();
  const aiConnection = useAiConnection(connectAi);
  const [read, setRead] = useState<ParseResumeResult | 'reading'>();
  // A PDF made of images has no resume to show or match, but its document explains the problem.
  const readDocument = read && read !== 'reading' && 'document' in read ? read : undefined;
  const document = readDocument?.document;
  const atsReport = useMemo(() => document && checkAtsReadability(document), [document]);
  const parsed = read && read !== 'reading' && read.ok ? read.parsed : undefined;
  const readLines = useMemo(() => parsed && listResumeLines(parsed), [parsed]);
  const resumeLines = report?.resume ?? readLines;

  return (
    <div className="mx-auto max-w-[1240px] pr-[max(var(--gutter),env(safe-area-inset-right))] pl-[max(var(--gutter),env(safe-area-inset-left))]">
      <SiteHeader />
      <main>
        <section
          aria-label="Analisar currículo"
          className={`grid items-start gap-[clamp(40px,6vw,96px)] pt-[clamp(16px,3vw,40px)] pb-[clamp(56px,7vw,96px)] lg:grid-cols-[minmax(0,1.15fr)_minmax(0,.85fr)] ${shortScreen}:pt-3`}
        >
          <div>
            {/* The only pill on the page: a small status badge, as in the SLabs HQ screens. */}
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue/25 bg-blue-bg/60 px-2.5 py-1 font-mono text-[11px] leading-none font-medium tracking-[0.08em] text-blue-strong uppercase">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-blue" />
              Grátis · no seu navegador · IA opcional
            </p>
            <h1
              className={`max-w-[24ch] text-[clamp(26px,0.9vw_+_19px,32px)] leading-[1.2] font-semibold tracking-[-0.022em] text-balance ${shortScreen}:text-[24px]`}
            >
              Seu currículo, lido como o <span className="mark-headline">recrutador</span> lê.
            </h1>
            <p className="mt-2 max-w-[52ch] text-[15px] leading-relaxed text-soft sm:text-base">
              Compare com a vaga, veja a nota de aderência e o que o robô de RH não consegue ler.
            </p>
            <EntryForm
              formatChoice={formatChoice}
              onFormat={setFormat}
              parseResume={parseResume}
              onReport={(next, jobText) => {
                setEdited(undefined);
                setComparison(next && { report: next, jobText, run: (comparison?.run ?? 0) + 1 });
              }}
              aiConnection={aiConnection}
              onRead={setRead}
              resumeNote={atsReport && atsNote(atsReport)}
            />
            {report && <MatchSummary report={report} />}
            {comparison && parsed && (
              <RewriteCard
                key={comparison.run}
                parsed={parsed}
                jobText={comparison.jobText}
                format={formatChoice.selected}
                scoreBefore={comparison.report.score}
                ai={aiConnection.state}
                onEdited={setEdited}
              />
            )}
            {atsReport && <AtsCard report={atsReport} />}
            {readDocument && exportResume && (
              <Suspense>
                <DownloadCard
                  read={readDocument}
                  format={formatChoice.selected}
                  exportResume={exportResume}
                  edited={comparison ? edited : undefined}
                />
              </Suspense>
            )}
          </div>
          {/* Once read, the user's own resume takes the example's place: never two resumes. */}
          {resumeLines ? (
            <HighlightedResume lines={resumeLines} compared={report !== undefined} />
          ) : (
            <ResumePreview labeled={read !== undefined} />
          )}
        </section>
        <FeatureList />
      </main>
      <SiteFooter />
    </div>
  );
}
