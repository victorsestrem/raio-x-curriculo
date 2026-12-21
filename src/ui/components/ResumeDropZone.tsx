import { useRef, useState, type ChangeEvent } from 'react';
import type { ParseResume, ParseResumeResult, ResumeSummary } from '../../application/parse-resume';
import {
  PARSE_ERROR_MESSAGES,
  splitFirstSentence,
  summaryMessage,
  unclassifiedMessage,
} from '../resume-messages';
import { buttonClass, labelClass, stepClass } from './button-styles';
import { UploadIcon } from './icons';

const ACCEPTED_FILES =
  '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

type ReadState =
  | { readonly status: 'idle' }
  | { readonly status: 'reading'; readonly fileName: string }
  | { readonly status: 'done'; readonly summary: ResumeSummary }
  | { readonly status: 'error'; readonly message: string };

interface ResumeDropZoneProps {
  /** Absent while the page is prerendered at build time; the browser build always passes it. */
  readonly parseResume?: ParseResume | undefined;
  /** One more line under the summary of a resume that was read. */
  readonly note?: string | undefined;
  /** Told when a read starts (`'reading'`) and how it ended. */
  readonly onRead?: ((read: ParseResumeResult | 'reading') => void) | undefined;
}

/**
 * File picker styled as a drop zone. The real <input type="file"> covers the whole zone
 * (transparent), so clicking anywhere or dropping a file onto it uses the browser's own
 * behavior. The file is read right away, in the browser, and a short summary is shown.
 */
export function ResumeDropZone({ parseResume, note, onRead }: ResumeDropZoneProps) {
  const [state, setState] = useState<ReadState>({ status: 'idle' });
  // A newer file wins: the answer for an older one that arrives late is ignored.
  const latestRead = useRef(0);

  async function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    // Cleared at once, so choosing the same file again (after fixing it, or after an error) still
    // fires a change event. The File object is already in hand.
    input.value = '';
    if (!file || !parseResume) return;

    const read = ++latestRead.current;
    setState({ status: 'reading', fileName: file.name });
    onRead?.('reading');
    const result = await parseResume(file);
    if (read !== latestRead.current) return;
    onRead?.(result);
    setState(
      result.ok
        ? { status: 'done', summary: result.summary }
        : { status: 'error', message: PARSE_ERROR_MESSAGES[result.error] },
    );
  }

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
          aria-describedby="resume-label resume-status"
          onChange={(event) => void handleChange(event)}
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
            <span className="font-mono text-[11px] tracking-[0.06em] text-pretty text-faint uppercase">
              PDF ou Word (.docx), até 10 MB
            </span>
          </span>
          <span className={buttonClass('ghost')}>Escolher arquivo</span>
        </label>
      </div>
      <ReadStatus state={state} note={note} />
    </div>
  );
}

/** Each state in the main screen's look: a quiet note, a white card, a light amber box. */
const statusClass = {
  reading: 'border-line bg-bg text-soft',
  done: 'border-line bg-paper text-ink shadow-card',
  error: 'border-amber/25 bg-amber-bg text-amber',
} as const;

/** Live region: screen readers announce "reading" and the result without moving focus. */
function ReadStatus({
  state,
  note,
}: {
  readonly state: ReadState;
  readonly note: string | undefined;
}) {
  const notes = state.status === 'done' ? [unclassifiedMessage(state.summary), note] : [];
  const [lead, rest] = state.status === 'error' ? splitFirstSentence(state.message) : ['', ''];

  return (
    <div id="resume-status" role="status" aria-live="polite">
      {state.status !== 'idle' && (
        <p
          className={`mt-2 rounded-control border px-3.5 py-3 text-sm leading-snug break-words ${statusClass[state.status]}`}
          data-status={state.status}
        >
          {state.status === 'reading' && `Lendo ${state.fileName}…`}
          {state.status === 'done' && summaryMessage(state.summary)}
          {state.status === 'error' && (
            <>
              <strong className="font-semibold">{lead}</strong>
              {rest && ` ${rest}`}
            </>
          )}
          {notes.map(
            (text) =>
              text && (
                <span key={text} className="mt-1 block text-[13px] text-faint">
                  {text}
                </span>
              ),
          )}
        </p>
      )}
    </div>
  );
}
