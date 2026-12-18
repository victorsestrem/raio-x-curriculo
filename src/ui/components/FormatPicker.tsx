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
            <div key={format} className="max-sm:flex-1">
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
                className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full px-5 text-sm font-medium text-soft shadow-[inset_0_0_0_1px_var(--color-line-strong)] transition-[background-color,box-shadow,color] duration-200 ease-snappy hover:text-ink peer-checked:bg-paper peer-checked:text-ink peer-checked:shadow-[inset_0_0_0_1.5px_var(--color-ink),0_1px_2px_rgb(22_23_26/0.06)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-blue motion-reduce:transition-none"
              >
                {format}{' '}
                <span className="font-normal text-faint">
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
