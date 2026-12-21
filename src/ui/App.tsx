import { useState } from 'react';
import type { AtsReport } from '../application/check-ats-readability';
import type { MatchReport } from '../application/match-resume-to-job';
import type { ParseResume } from '../application/parse-resume';
import { getResumeFormatChoice } from '../application/resume-formats';
import { AtsCard } from './components/AtsCard';
import { EntryForm } from './components/EntryForm';
import { FeatureList } from './components/FeatureList';
import { HighlightedResume, MatchSummary } from './components/MatchResult';
import { ResumePreview } from './components/ResumePreview';
import { SiteFooter } from './components/SiteFooter';
import { SiteHeader } from './components/SiteHeader';

// Phones in landscape and other short screens: a smaller hero so the form starts sooner.
const shortScreen = '[@media(max-height:500px)_and_(max-width:1023px)]';

interface AppProps {
  /** Wired in `main.tsx` (the composition root). Absent when the page is prerendered at build time. */
  readonly parseResume?: ParseResume;
}

export function App({ parseResume }: AppProps) {
  const formatChoice = getResumeFormatChoice();
  const [report, setReport] = useState<MatchReport>();
  const [atsReport, setAtsReport] = useState<AtsReport>();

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
              Grátis · privado · no seu navegador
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
              parseResume={parseResume}
              onReport={setReport}
              onAtsReport={setAtsReport}
            />
            {report && <MatchSummary report={report} />}
            {atsReport && <AtsCard report={atsReport} />}
          </div>
          {/* With a result, the user's own resume takes the example's place: never two resumes. */}
          {report ? <HighlightedResume lines={report.resume} /> : <ResumePreview />}
        </section>
        <FeatureList />
      </main>
      <SiteFooter />
    </div>
  );
}
