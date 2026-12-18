import type { ResumeFormat } from '../../application/resume-formats';
import { labelClass } from './button-styles';

const FORMAT_LABELS: Readonly<Record<ResumeFormat, string>> = {
  BR: 'Brasil',
  US: 'EUA',
};

interface FormatPickerProps {
  readonly formats: readonly ResumeFormat[];
  readonly defaultFormat: ResumeFormat;
}

export function FormatPicker({ formats, defaultFormat }: FormatPickerProps) {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className={labelClass}>Modelo</legend>
      <div className="flex gap-2">
        {formats.map((format) => {
          const id = `format-${format.toLowerCase()}`;
          return (
            <div key={format} className="max-md:flex-1">
              <input
                type="radio"
                name="format"
                id={id}
                value={format}
                defaultChecked={format === defaultFormat}
                className="peer visually-hidden"
              />
              <label
                htmlFor={id}
                className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full px-[18px] text-sm font-semibold shadow-[inset_0_0_0_1.5px_var(--color-line)] peer-checked:bg-ink peer-checked:text-white peer-checked:shadow-none peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue max-md:px-2.5"
              >
                {format}{' '}
                <span className="font-normal text-faint [.peer:checked~label_&]:text-on-ink-muted">
                  {FORMAT_LABELS[format]}
                </span>
              </label>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
