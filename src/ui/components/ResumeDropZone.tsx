import { buttonClass, labelClass } from './button-styles';

const ACCEPTED_FILES =
  '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/**
 * File picker styled as a drop zone. The real <input type="file"> covers the whole zone
 * (transparent), so clicking anywhere or dropping a file onto it uses the browser's own
 * behavior. Reading the file arrives in phase 2.
 */
export function ResumeDropZone() {
  return (
    <div>
      <span className={labelClass}>Currículo</span>
      <div className="relative">
        <input
          id="resume-file"
          name="resume"
          type="file"
          accept={ACCEPTED_FILES}
          className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0"
        />
        <label
          htmlFor="resume-file"
          className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-field border-[1.5px] border-dashed border-line p-[18px] peer-hover:border-blue peer-hover:bg-blue-tint peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue"
        >
          <span className={buttonClass('solid')}>Escolher arquivo</span>
          <span className="grid min-w-0 gap-0.5">
            <b className="text-[15px]">ou solte aqui</b>
            <span className="text-[13px] text-faint">PDF ou Word (.docx)</span>
          </span>
        </label>
      </div>
    </div>
  );
}
