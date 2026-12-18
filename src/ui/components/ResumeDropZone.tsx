import { buttonClass, labelClass, stepClass } from './button-styles';
import { UploadIcon } from './icons';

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
          className="flex min-h-[76px] flex-wrap items-center gap-x-3.5 gap-y-3 rounded-control border border-line bg-bg px-3.5 py-3 transition-[border-color,background-color] duration-150 ease-snappy peer-hover:border-blue/40 peer-hover:bg-blue-tint peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-blue motion-reduce:transition-none"
        >
          <span className="grid size-10 flex-none place-items-center rounded-control bg-blue-bg text-blue">
            <UploadIcon className="size-5" />
          </span>
          <span className="grid min-w-0 flex-1 gap-0.5 text-sm text-soft">
            <span>ou solte aqui</span>
            <span className="font-mono text-[11px] tracking-[0.06em] whitespace-nowrap text-faint uppercase">
              PDF ou Word (.docx)
            </span>
          </span>
          <span className={buttonClass('ghost')}>Escolher arquivo</span>
        </label>
      </div>
    </div>
  );
}
