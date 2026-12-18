import { getResumeFormatChoice } from '../application/resume-formats';
import { EntryForm } from './components/EntryForm';
import { FeatureList } from './components/FeatureList';
import { ResumePreview } from './components/ResumePreview';
import { SiteFooter } from './components/SiteFooter';
import { SiteHeader } from './components/SiteHeader';

// Phones in landscape and other short screens: a smaller hero so the form starts sooner.
const shortScreen = '[@media(max-height:500px)_and_(max-width:1023px)]';

export function App() {
  const formatChoice = getResumeFormatChoice();

  return (
    <div className="mx-auto max-w-[1240px] pr-[max(var(--gutter),env(safe-area-inset-right))] pl-[max(var(--gutter),env(safe-area-inset-left))]">
      <SiteHeader />
      <main>
        <section
          aria-label="Analisar currículo"
          className={`grid items-start gap-[clamp(40px,6vw,96px)] pt-[clamp(24px,5vw,64px)] pb-[clamp(56px,8vw,112px)] lg:grid-cols-[minmax(0,1.15fr)_minmax(0,.85fr)] ${shortScreen}:pt-3`}
        >
          <div>
            <h1
              className={`max-w-[18ch] text-[clamp(34px,1.5vw_+_22px,48px)] leading-[1.08] font-medium tracking-[-0.032em] text-balance lg:max-w-[22ch] ${shortScreen}:text-[28px]`}
            >
              Seu currículo, lido como o <span className="mark-headline">recrutador</span> lê.
            </h1>
            <p className="mt-4 max-w-[46ch] text-base leading-relaxed text-soft sm:text-[17px]">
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
