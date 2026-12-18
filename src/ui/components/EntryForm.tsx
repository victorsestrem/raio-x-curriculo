import type { FormEvent } from 'react';
import type { ParseResume } from '../../application/parse-resume';
import type { ResumeFormatChoice } from '../../application/resume-formats';
import { AiKeyBox } from './AiKeyBox';
import { buttonClass, fieldClass, labelClass, stepClass } from './button-styles';
import { FormatPicker } from './FormatPicker';
import { ArrowRightIcon, LockIcon } from './icons';
import { ResumeDropZone } from './ResumeDropZone';

interface EntryFormProps {
  readonly formatChoice: ResumeFormatChoice;
  readonly parseResume?: ParseResume | undefined;
}

/**
 * Entry form. The resume is read as soon as it is chosen (phase 2); the analysis behind
 * "Ver meu raio-x" arrives in phase 3, so submitting does nothing yet.
 */
export function EntryForm({ formatChoice, parseResume }: EntryFormProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
  }

  return (
    <form
      aria-label="Analisar currículo"
      onSubmit={handleSubmit}
      className="mt-[clamp(24px,2.6vw,32px)] grid gap-[clamp(20px,2vw,24px)] rounded-card border border-line bg-paper p-[clamp(18px,2.2vw,28px)] shadow-card"
    >
      <ResumeDropZone parseResume={parseResume} />

      <div className={stepClass}>
        <label className={labelClass} htmlFor="job-description">
          Texto da vaga
        </label>
        <textarea
          id="job-description"
          name="jobDescription"
          rows={4}
          placeholder="Cole a descrição completa: requisitos, tarefas e diferenciais."
          className={`${fieldClass} min-h-[116px] resize-y`}
        />
      </div>

      <div className={`${stepClass} gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] sm:gap-8`}>
        <FormatPicker formats={formatChoice.formats} defaultFormat={formatChoice.selected} />
        <AiKeyBox />
      </div>

      {/* Action band: the privacy note on the left, the one accent button on the right. */}
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 border-t border-line pt-[clamp(16px,2vw,22px)] sm:flex-row-reverse">
        <button type="submit" className={`${buttonClass('blue', 'lg')} max-sm:w-full`}>
          Ver meu raio-x
          <ArrowRightIcon className="size-4" />
        </button>
        <p className="flex items-center gap-2 text-[13px] text-faint">
          <LockIcon className="size-3.5 flex-none text-faint" />
          Seu currículo não sai do seu computador.
        </p>
      </div>
    </form>
  );
}
