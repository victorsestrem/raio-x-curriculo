import type { FormEvent } from 'react';
import type { ResumeFormatChoice } from '../../application/resume-formats';
import { AiKeyBox } from './AiKeyBox';
import { buttonClass, fieldClass, labelClass, stepClass } from './button-styles';
import { FormatPicker } from './FormatPicker';
import { LockIcon } from './icons';
import { ResumeDropZone } from './ResumeDropZone';

interface EntryFormProps {
  readonly formatChoice: ResumeFormatChoice;
}

/** Static entry form. Analysis is wired in phases 2 and 3, so submitting does nothing yet. */
export function EntryForm({ formatChoice }: EntryFormProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
  }

  return (
    <form
      aria-label="Analisar currículo"
      onSubmit={handleSubmit}
      className="mt-[clamp(32px,4vw,48px)] grid border-t border-line"
    >
      <ResumeDropZone />

      <div className={`${stepClass} gap-2.5`}>
        <label className={labelClass} htmlFor="job-description">
          Texto da vaga
        </label>
        <textarea
          id="job-description"
          name="jobDescription"
          rows={5}
          placeholder="Cole a descrição completa: requisitos, tarefas e diferenciais."
          className={`${fieldClass} min-h-[140px] resize-y`}
        />
      </div>

      <div className={`${stepClass} gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] sm:gap-8`}>
        <FormatPicker formats={formatChoice.formats} defaultFormat={formatChoice.selected} />
        <AiKeyBox />
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-3.5 pt-7">
        <button type="submit" className={`${buttonClass('blue', 'lg')} max-sm:w-full`}>
          Ver meu raio-x
        </button>
        <p className="flex items-center gap-2 text-sm text-soft">
          <LockIcon className="size-4 flex-none text-blue" />
          Seu currículo não sai do seu computador.
        </p>
      </div>
    </form>
  );
}
