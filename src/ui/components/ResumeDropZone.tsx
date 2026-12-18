import { buttonClass, labelClass, stepClass } from './button-styles';

const ACCEPTED_FILES =
  '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/**
 * File picker styled as a drop zone. The real <input type="file"> covers the whole zone
 * (transparent), so clicking anywhere or dropping a file onto it uses the browser's own
 * behavior. Reading the file arrives in phase 2.
 */
export function ResumeDropZone() {
  return (
    <div className={stepClass}>
      <span className={labelClass} id="resume-label">
        Currículo
      </span>
      <div className="relative">
        <input
          id="resume-file"
          name="resume"
          type="file"
          accept={ACCEPTED_FILES}
          aria-describedby="resume-label"
          className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0"
        />
        <label
          htmlFor="resume-file"
          className="flex min-h-[76px] flex-wrap items-center gap-x-4 gap-y-3 rounded-field border border-line bg-paper px-3.5 py-3.5 shadow-[0_1px_2px_rgb(22_23_26/0.03)] transition-[border-color,background-color] duration-200 ease-snappy peer-hover:border-blue/50 peer-hover:bg-blue-tint peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-blue motion-reduce:transition-none"
        >
          <span className={buttonClass('ghost')}>Escolher arquivo</span>
          <span className="grid min-w-0 gap-0.5 text-[15px] text-soft">
            <span>ou solte aqui</span>
            <span className="text-[13px] text-faint">PDF ou Word (.docx)</span>
          </span>
        </label>
      </div>
    </div>
  );
}
