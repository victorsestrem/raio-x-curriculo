import { getResumeFormatChoice } from '../application/resume-formats';
import { EntryForm } from './components/EntryForm';
import { FeatureList } from './components/FeatureList';
import { ResumePreview } from './components/ResumePreview';
import { SiteFooter } from './components/SiteFooter';
import { SiteHeader } from './components/SiteHeader';

export function App() {
  const formatChoice = getResumeFormatChoice();

  return (
    <div className="mx-auto max-w-[1320px] px-4 md:px-10">
      <SiteHeader />
      <main>
        <section className="grid items-start gap-8 pt-4 pb-12 md:gap-14 md:pt-8 md:pb-[72px] split:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div>
            <h1 className="text-[clamp(2.25rem,3.2vw_+_0.875rem,4rem)] leading-[1.02] font-bold tracking-[-0.045em] text-balance">
              Seu currículo, lido como o <em className="mark-blue not-italic">recrutador</em> lê.
            </h1>
            <p className="mt-[18px] max-w-[44ch] text-base text-soft md:text-lg">
              Compare com a vaga, veja a nota de aderência e o que o robô de RH não consegue ler.
            </p>
            <EntryForm formatChoice={formatChoice} />
          </div>
          <ResumePreview />
        </section>
        <FeatureList />
      </main>
      <SiteFooter />
    </div>
  );
}
