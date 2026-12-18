import type { FormEvent } from 'react';
import type { ResumeFormatChoice } from '../../application/resume-formats';
import { AiKeyBox } from './AiKeyBox';
import { buttonClass, fieldClass, labelClass } from './button-styles';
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
      className="mt-9 grid gap-5 rounded-card bg-paper px-4 py-[18px] shadow-card md:p-7"
    >
      <ResumeDropZone />

      <div>
        <label className={labelClass} htmlFor="job-description">
          Texto da vaga
        </label>
        <textarea
          id="job-description"
          name="jobDescription"
          rows={5}
          placeholder="Cole a descrição completa: requisitos, tarefas, diferenciais."
          className={`${fieldClass} resize-y`}
        />
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <FormatPicker formats={formatChoice.formats} defaultFormat={formatChoice.selected} />
        <AiKeyBox />
      </div>

      <div className="flex flex-wrap items-center gap-x-[18px] gap-y-3">
        <button type="submit" className={`${buttonClass('blue', 'lg')} max-md:w-full`}>
          Ver meu raio-x
        </button>
        <p className="flex items-center gap-2 text-sm text-soft">
          <LockIcon className="size-[18px] flex-none text-blue" />
          Seu currículo não sai do seu computador.
        </p>
      </div>
    </form>
  );
}
