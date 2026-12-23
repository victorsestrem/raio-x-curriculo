import { useMemo, useState } from 'react';
import {
  reviewExport,
  type DocumentKind,
  type ExportedFile,
  type ExportError,
  type ExportResume,
} from '../../application/export-resume';
import type { ParsedResume, ParseResumeResult } from '../../application/parse-resume';
import type { ResumeFormat } from '../../application/resume-formats';
import {
  EXPORT_ERRORS,
  FORMAT_LABELS,
  FORMAT_NOTE,
  missingMessage,
  removedMessage,
} from '../export-messages';
import { saveFile } from '../save-file';
import { buttonClass, labelClass } from './button-styles';
import { DownloadIcon } from './icons';

interface DownloadCardProps {
  /** A resume that was read, or a PDF made of images, which has nothing to download. */
  readonly read: Extract<ParseResumeResult, { readonly document: unknown }>;
  readonly format: ResumeFormat;
  readonly exportResume: ExportResume;
  /** The resume with the sentences accepted in the AI rewrite, when there is one. */
  readonly edited?: ParsedResume | undefined;
}

const cardClass =
  'mt-[clamp(20px,2vw,24px)] rounded-card border border-line bg-paper p-[clamp(18px,2.2vw,28px)] shadow-card';

/** "Baixar o currículo": the resume that was read, in Word or PDF, in the chosen format. */
export function DownloadCard({ read, format, exportResume, edited }: DownloadCardProps) {
  return (
    <section aria-labelledby="download-title" className={cardClass}>
      <h2 id="download-title" className={`${labelClass} mb-3`}>
        Baixar o currículo
      </h2>
      {read.ok ? (
        // A new format is another file: what was said about the last one goes away.
        <Download
          key={format}
          read={read}
          format={format}
          exportResume={exportResume}
          edited={edited}
        />
      ) : (
        <p className="text-sm leading-relaxed text-soft">
          Não dá para baixar: o seu PDF é uma imagem e não tem texto para passar ao modelo. Envie um
          PDF ou Word com texto e o download aparece aqui.
        </p>
      )}
    </section>
  );
}

const FILE_LABELS: Readonly<Record<DocumentKind, string>> = { docx: 'Word', pdf: 'PDF' };

type DownloadState =
  | { readonly status: 'idle' }
  | { readonly status: 'making'; readonly kind: DocumentKind }
  | { readonly status: 'done'; readonly file: ExportedFile }
  | { readonly status: 'error'; readonly error: ExportError };

function Download({
  read: { parsed, document },
  format,
  exportResume,
  edited,
}: DownloadCardProps & { readonly read: { readonly ok: true } }) {
  const changed = edited !== undefined && edited !== parsed;
  const [state, setState] = useState<DownloadState>({ status: 'idle' });
  // What may be lost is about reading the original; the accepted sentences replace it on purpose.
  const review = useMemo(
    () => reviewExport(parsed, document.lines, format),
    [parsed, document, format],
  );

  async function download(kind: DocumentKind) {
    if (state.status === 'making') return;
    setState({ status: 'making', kind });
    const result = await exportResume({ parsed: edited ?? parsed, format, kind });
    if (result.ok) saveFile(result.file);
    setState(
      result.ok ? { status: 'done', file: result.file } : { status: 'error', error: result.error },
    );
  }

  return (
    <>
      <p className="text-[15px] text-ink">
        Seu currículo em uma coluna, no modelo {FORMAT_LABELS[format]}
        {changed ? ', com as frases que você aceitou.' : '.'}
      </p>
      <p className="mt-1 text-[13px] leading-relaxed text-faint">{FORMAT_NOTE[format]}</p>

      {review.removed.length > 0 && (
        <p className="mt-3 text-sm leading-relaxed break-words text-soft">
          {removedMessage(review.removed, format)}
        </p>
      )}
      <LostLines lines={review.lost} />

      <div className="mt-4 flex flex-wrap gap-2">
        {(['docx', 'pdf'] as const).map((kind) => (
          <button
            key={kind}
            type="button"
            // Not `disabled`: the focus would be lost while the file is made.
            aria-disabled={state.status === 'making'}
            onClick={() => void download(kind)}
            className={`${buttonClass('ghost')} max-sm:grow aria-disabled:cursor-default aria-disabled:text-faint`}
          >
            <DownloadIcon className="size-4 shrink-0 text-blue" />
            Baixar em {FILE_LABELS[kind]}
          </button>
        ))}
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-faint">
        Abra e confira antes de enviar: a leitura do seu arquivo pode ter errado algum trecho.
      </p>
      <DownloadStatus state={state} />
    </>
  );
}

/** Live region: tells when the file is being made, that it was saved, or that it failed. */
function DownloadStatus({ state }: { readonly state: DownloadState }) {
  const missing = state.status === 'done' ? state.file.missingCharacters : [];
  return (
    <div id="download-status" aria-live="polite">
      {state.status === 'making' && (
        <p className={`${noteClass} border-line bg-bg text-soft`}>
          Criando o arquivo {FILE_LABELS[state.kind]}…
        </p>
      )}
      {state.status === 'done' && (
        <p className={`${noteClass} border-line bg-paper text-ink`}>
          Pronto: {state.file.name}
          {missing.length > 0 && (
            <span className="mt-1 block text-amber">{missingMessage(missing)}</span>
          )}
        </p>
      )}
      {state.status === 'error' && (
        <p className={`${noteClass} border-amber/25 bg-amber-bg text-amber`}>
          {EXPORT_ERRORS[state.error]}
        </p>
      )}
    </div>
  );
}

const noteClass = 'mt-3 rounded-control border px-3.5 py-3 text-sm leading-snug break-words';

/** Stretches of the original that the file may lack. React escapes them, as all text of the file. */
function LostLines({ lines }: { readonly lines: readonly string[] }) {
  if (lines.length === 0) return null;
  return (
    <div className={`${noteClass} border-amber/25 bg-amber-bg text-amber`}>
      <p className="font-semibold">Estes trechos podem não estar no arquivo:</p>
      {/* The box scrolls, so the keyboard must be able to reach it. */}
      <div
        role="region"
        aria-label="Trechos para conferir"
        tabIndex={0}
        className="mt-1 max-h-48 overflow-y-auto"
      >
        <ul>
          {lines.map((line, index) => (
            <li key={index}>“{line}”</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
