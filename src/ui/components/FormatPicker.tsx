import type { ResumeFormat } from '../../application/resume-formats';
import { controlHeight, labelClass } from './button-styles';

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
                className={`${controlHeight} inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-control border border-line-strong bg-paper px-4 text-sm font-medium text-soft transition-colors duration-150 hover:text-ink peer-checked:border-blue/35 peer-checked:bg-blue-bg peer-checked:font-semibold peer-checked:text-blue-strong peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-blue motion-reduce:transition-none`}
              >
                {format}{' '}
                <span className="font-normal text-faint [.peer:checked~label_&]:text-blue-strong">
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
