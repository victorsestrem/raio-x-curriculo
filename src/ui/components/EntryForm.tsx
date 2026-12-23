import { useState, type FormEvent } from 'react';
import { matchResumeToJob, type MatchReport } from '../../application/match-resume-to-job';
import type { ParsedResume, ParseResume, ParseResumeResult } from '../../application/parse-resume';
import type { ResumeFormat, ResumeFormatChoice } from '../../application/resume-formats';
import { MATCH_ERROR_MESSAGES } from '../match-messages';
import { splitFirstSentence } from '../resume-messages';
import type { AiConnection } from '../use-ai-connection';
import { AiBox } from './AiBox';
import { buttonClass, fieldClass, labelClass, stepClass } from './button-styles';
import { FormatPicker } from './FormatPicker';
import { ArrowRightIcon, LockIcon } from './icons';
import { ResumeDropZone } from './ResumeDropZone';

interface EntryFormProps {
  readonly formatChoice: ResumeFormatChoice;
  readonly onFormat: (format: ResumeFormat) => void;
  readonly parseResume?: ParseResume | undefined;
  /**
   * Receives the result of "Ver meu raio-x" with the job it was compared with, or `undefined` when
   * there is none to show.
   */
  readonly onReport?: ((report: MatchReport | undefined, jobText: string) => void) | undefined;
  /** Told when a read starts (`'reading'`) and how it ended. */
  readonly onRead?: ((read: ParseResumeResult | 'reading') => void) | undefined;
  /** One more line under the summary of a resume that was read. */
  readonly resumeNote?: string | undefined;
  readonly aiConnection: AiConnection;
}

/**
 * Entry form. The resume is read as soon as it is chosen, and the result is handed up; "Ver meu raio-x" compares it with the
 * pasted job, here in the browser, and hands the report up. A missing piece gets an amber note.
 */
export function EntryForm({
  formatChoice,
  onFormat,
  parseResume,
  onReport,
  onRead,
  resumeNote,
  aiConnection,
}: EntryFormProps) {
  const [resume, setResume] = useState<ParsedResume | 'reading'>();
  const [problem, setProblem] = useState<string>();

  function handleRead(read: ParseResumeResult | 'reading') {
    if (read === 'reading') setResume(read);
    else setResume(read.ok ? read.parsed : undefined);
    onRead?.(read);
    // A note about the previous state ("choose your resume first") and a result for the previous
    // resume would both be stale.
    setProblem(undefined);
    onReport?.(undefined, '');
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const field = new FormData(event.currentTarget).get('jobDescription');
    const jobText = typeof field === 'string' ? field : '';
    const outcome =
      resume === undefined
        ? ({ ok: false, error: 'no-resume' } as const)
        : resume === 'reading'
          ? ({ ok: false, error: 'reading' } as const)
          : matchResumeToJob(resume, jobText);
    setProblem(outcome.ok ? undefined : MATCH_ERROR_MESSAGES[outcome.error]);
    onReport?.(outcome.ok ? outcome.report : undefined, jobText);
  }

  return (
    <form
      aria-label="Analisar currículo"
      onSubmit={handleSubmit}
      className="mt-[clamp(24px,2.6vw,32px)] grid gap-[clamp(20px,2vw,24px)] rounded-card border border-line bg-paper p-[clamp(18px,2.2vw,28px)] shadow-card"
    >
      <ResumeDropZone parseResume={parseResume} note={resumeNote} onRead={handleRead} />

      <div className={stepClass}>
        <label className={labelClass} htmlFor="job-description">
          Texto da vaga
        </label>
        <p id="job-description-hint" className="-mt-1 text-[13px] text-faint">
          Copie o anúncio da vaga que você quer (LinkedIn, Gupy ou site da empresa) e cole aqui.
          Comparamos com o seu currículo e mostramos a nota e o que falta.
        </p>
        <textarea
          id="job-description"
          aria-describedby="job-description-hint"
          name="jobDescription"
          rows={4}
          placeholder="Cole a descrição completa: requisitos, tarefas e diferenciais."
          className={`${fieldClass} min-h-[116px] resize-y`}
        />
      </div>

      <div className={`${stepClass} gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] sm:gap-8`}>
        <FormatPicker
          formats={formatChoice.formats}
          selected={formatChoice.selected}
          onSelect={onFormat}
        />
        <AiBox connection={aiConnection} />
      </div>

      {problem !== undefined && <ProblemNote message={problem} />}

      {/* Action band: the privacy note on the left, the one accent button on the right. */}
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 border-t border-line pt-[clamp(16px,2vw,22px)] sm:flex-row-reverse">
        <button type="submit" className={`${buttonClass('blue', 'lg')} max-sm:w-full`}>
          Ver meu raio-x
          <ArrowRightIcon className="size-4" />
        </button>
        <p className="flex items-center gap-2 text-[13px] text-faint">
          <LockIcon className="size-3.5 flex-none text-faint" />
          Seu currículo só sai do seu computador se você pedir a IA, e você vê o texto antes.
        </p>
      </div>
    </form>
  );
}

/** Why there is no result yet, in the light amber box the drop zone uses for errors. */
function ProblemNote({ message }: { readonly message: string }) {
  const [lead, rest] = splitFirstSentence(message);
  return (
    <p
      role="alert"
      className="-mb-1 rounded-control border border-amber/25 bg-amber-bg px-3.5 py-3 text-sm leading-snug break-words text-amber"
    >
      <strong className="font-semibold">{lead}</strong>
      {rest && ` ${rest}`}
    </p>
  );
}
