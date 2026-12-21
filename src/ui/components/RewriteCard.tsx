import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { matchResumeToJob } from '../../application/match-resume-to-job';
import type { ParsedResume } from '../../application/parse-resume';
import type { ResumeFormat } from '../../application/resume-formats';
import {
  acceptSuggestions,
  prepareRewrite,
  readRewriteAnswer,
  type Rewrite,
  type RewriteErrorCode,
  type Suggestion,
} from '../../application/rewrite-resume';
import { AI_ERRORS, inventedMessage } from '../ai-messages';
import type { AiConnectionState } from '../use-ai-connection';
import { buttonClass, fieldClass, labelClass } from './button-styles';

interface RewriteCardProps {
  readonly parsed: ParsedResume;
  readonly jobText: string;
  readonly format: ResumeFormat;
  /** The score of the resume as it was read. */
  readonly scoreBefore: number;
  readonly ai: AiConnectionState;
  /** Receives the resume with the accepted sentences, for the download. */
  readonly onEdited: (edited: ParsedResume) => void;
}

type Work =
  | { readonly status: 'idle' }
  | { readonly status: 'writing'; readonly controller: AbortController }
  | { readonly status: 'error'; readonly error: RewriteErrorCode };

const cardClass =
  'mt-[clamp(20px,2vw,24px)] rounded-card border border-line bg-paper p-[clamp(18px,2.2vw,28px)] shadow-card';
const noteClass = 'mt-3 rounded-control border px-3.5 py-3 text-sm leading-snug break-words';

/**
 * "Melhorar com IA": two free ways to get new sentences (the user's OpenRouter account, or a
 * prompt to paste into any chat), then a review where each one is accepted or refused, with what
 * the resume does not say marked, and the score with the accepted ones.
 */
export function RewriteCard({
  parsed,
  jobText,
  format,
  scoreBefore,
  ai,
  onEdited,
}: RewriteCardProps) {
  const prompt = useMemo(() => prepareRewrite(parsed, jobText, format), [parsed, jobText, format]);
  const [work, setWork] = useState<Work>({ status: 'idle' });
  const [rewrite, setRewrite] = useState<Rewrite>();
  const [accepted, setAccepted] = useState<ReadonlySet<string>>(new Set());
  const [copied, setCopied] = useState<'yes' | 'failed'>();
  const answerField = useRef<HTMLTextAreaElement>(null);

  function show(outcome: ReturnType<typeof readRewriteAnswer>) {
    if (outcome.ok) {
      setRewrite(outcome.rewrite);
      setAccepted(new Set());
      setWork({ status: 'idle' });
    } else if (outcome.error !== 'cancelled') {
      setWork({ status: 'error', error: outcome.error });
    } else {
      setWork({ status: 'idle' });
    }
  }

  async function askAi() {
    if (ai.status !== 'on' || work.status === 'writing') return;
    const controller = new AbortController();
    setWork({ status: 'writing', controller });
    show(await ai.rewrite(prompt, controller.signal));
  }

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt.copyText);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  }

  function readPasted() {
    show(readRewriteAnswer(prompt, answerField.current?.value ?? ''));
  }

  const edited = useMemo(
    () =>
      acceptSuggestions(
        parsed,
        (rewrite?.suggestions ?? []).filter(({ id }) => accepted.has(id)),
      ),
    [parsed, rewrite, accepted],
  );
  useEffect(() => {
    onEdited(edited);
  }, [edited, onEdited]);
  const scoreAfter = useMemo(() => {
    const outcome = matchResumeToJob(edited, jobText);
    return outcome.ok ? outcome.report.score : scoreBefore;
  }, [edited, jobText, scoreBefore]);

  return (
    <section aria-labelledby="rewrite-title" className={cardClass}>
      <h2 id="rewrite-title" className={`${labelClass} mb-3`}>
        Melhorar com IA
      </h2>
      <p className="text-[15px] leading-relaxed text-ink">
        A IA reescreve as frases do seu currículo para esta vaga: o que você fez e o resultado. Ela
        não pode inventar: o que falta vira pergunta, e marcamos os números e nomes novos que
        encontrarmos.
      </p>
      <p className="mt-1 text-[13px] leading-relaxed text-faint">
        Nome, e-mail, telefone, links, endereço e documentos não vão para a IA.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {ai.status === 'on' && (
          <button
            type="button"
            aria-disabled={work.status === 'writing'}
            onClick={() => void askAi()}
            className={`${buttonClass('ghost')} max-sm:grow aria-disabled:cursor-default aria-disabled:text-faint`}
          >
            Reescrever com a {ai.name}
          </button>
        )}
        <button
          type="button"
          onClick={() => void copyPrompt()}
          className={`${buttonClass('ghost')} max-sm:grow`}
        >
          Copiar o pedido
        </button>
      </div>

      <div aria-live="polite">
        {work.status === 'writing' && (
          <div className={`${noteClass} flex flex-wrap items-center gap-3 border-line bg-bg`}>
            <p className="text-soft">
              A IA está escrevendo. Os modelos grátis podem levar um minuto.
            </p>
            <button
              type="button"
              onClick={() => {
                work.controller.abort();
              }}
              className={buttonClass('ghost')}
            >
              Cancelar
            </button>
          </div>
        )}
        {work.status === 'error' && (
          <p className={`${noteClass} border-amber/25 bg-amber-bg text-amber`}>
            {AI_ERRORS[work.error]}
          </p>
        )}
      </div>

      {copied && (
        <PastedAnswer
          copied={copied}
          copyText={prompt.copyText}
          field={answerField}
          onRead={readPasted}
        />
      )}

      {rewrite && (
        <Review
          rewrite={rewrite}
          accepted={accepted}
          scoreBefore={scoreBefore}
          scoreAfter={scoreAfter}
          onChoose={setAccepted}
        />
      )}
    </section>
  );
}

/** The "copy the prompt" path: where the prompt went, and where the chat's answer comes back. */
function PastedAnswer({
  copied,
  copyText,
  field,
  onRead,
}: {
  readonly copied: 'yes' | 'failed';
  readonly copyText: string;
  readonly field: RefObject<HTMLTextAreaElement | null>;
  readonly onRead: () => void;
}) {
  return (
    <div className="mt-4 grid gap-2 border-t border-line pt-4">
      {copied === 'yes' ? (
        <p role="status" className="text-sm leading-relaxed text-ink">
          Pedido copiado. Cole no ChatGPT, no Claude ou no Gemini e traga a resposta de volta aqui.
        </p>
      ) : (
        <>
          <p role="status" className="text-sm leading-relaxed text-ink">
            Não deu para copiar sozinho. Selecione o pedido abaixo, copie e cole no chat da IA.
          </p>
          <label className={`${labelClass} mt-1 mb-0`} htmlFor="ai-prompt">
            Texto para colar no chat
          </label>
          <textarea
            id="ai-prompt"
            readOnly
            value={copyText}
            rows={4}
            className={`${fieldClass} min-h-[96px] font-mono text-[13px]`}
          />
        </>
      )}
      <p className="text-[13px] leading-relaxed text-faint">
        No chat, o texto segue as regras de lá: o Gemini grátis, por exemplo, pode usar o que você
        cola para treinar e ser lido por pessoas.
      </p>
      <label className={`${labelClass} mt-2 mb-0`} htmlFor="ai-answer">
        Resposta da IA
      </label>
      <textarea
        id="ai-answer"
        ref={field}
        rows={4}
        spellCheck={false}
        placeholder="Cole aqui a resposta inteira, com as chaves { }."
        className={`${fieldClass} min-h-[96px]`}
      />
      <div>
        <button type="button" onClick={onRead} className={buttonClass('ghost')}>
          Ler a resposta
        </button>
      </div>
    </div>
  );
}

/** Each new sentence beside the old one, accepted or refused one by one, and the score with them. */
function Review({
  rewrite: { suggestions, questions },
  accepted,
  scoreBefore,
  scoreAfter,
  onChoose,
}: {
  readonly rewrite: Rewrite;
  readonly accepted: ReadonlySet<string>;
  readonly scoreBefore: number;
  readonly scoreAfter: number;
  readonly onChoose: (ids: ReadonlySet<string>) => void;
}) {
  function decide(id: string, accept: boolean) {
    const next = new Set(accepted);
    if (accept) next.add(id);
    else next.delete(id);
    onChoose(next);
  }

  return (
    <div className="mt-5 grid gap-4 border-t border-line pt-5">
      <p aria-live="polite" className="text-[15px] text-ink" data-testid="rewrite-score">
        Nota: <strong className="font-semibold tabular-nums">{scoreBefore}</strong> antes,{' '}
        <strong className="font-semibold tabular-nums">{scoreAfter}</strong> com as frases aceitas.
      </p>
      {suggestions.length === 0 ? (
        <p className="text-sm text-soft">A IA não trouxe frases novas para o seu currículo.</p>
      ) : (
        <ol aria-label="Frases novas" className="grid gap-3">
          {suggestions.map((suggestion) => (
            <SuggestionItem
              key={suggestion.id}
              suggestion={suggestion}
              accepted={accepted.has(suggestion.id)}
              onDecide={(accept) => {
                decide(suggestion.id, accept);
              }}
            />
          ))}
        </ol>
      )}
      {questions.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-ink">Perguntas para você</h3>
          <p className="mt-0.5 text-[13px] text-faint">
            Se a resposta for sim, escreva no currículo com as suas palavras.
          </p>
          <ul className="mt-2 grid list-disc gap-1 pl-5 text-sm text-soft">
            {questions.map((question, index) => (
              <li key={index}>{question}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-[13px] text-faint">O download abaixo usa as frases que você aceitar.</p>
    </div>
  );
}

function SuggestionItem({
  suggestion: { id, kind, where, before, after, invented },
  accepted,
  onDecide,
}: {
  readonly suggestion: Suggestion;
  readonly accepted: boolean;
  readonly onDecide: (accept: boolean) => void;
}) {
  const title = kind === 'summary' ? 'Resumo' : where;
  const warning = `invented-${id.replace('.', '-')}`;
  return (
    <li
      aria-label={title}
      className={`rounded-control border p-3.5 ${accepted ? 'border-blue/40 bg-blue-bg/40' : 'border-line'}`}
    >
      {title && <p className="mb-2 text-[13px] text-faint">{title}</p>}
      <dl className="grid gap-1.5 text-sm leading-relaxed break-words">
        <div>
          <dt className="text-xs font-medium tracking-[0.06em] text-faint uppercase">Antes</dt>
          <dd className="text-soft">{before || 'Sem resumo no currículo.'}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium tracking-[0.06em] text-faint uppercase">Depois</dt>
          <dd className="text-ink">{after}</dd>
        </div>
      </dl>
      {invented.length > 0 && (
        <p id={warning} className={`${noteClass} border-amber/25 bg-amber-bg text-amber`}>
          {inventedMessage(invented)}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={accepted}
          // The warning is read with the button, so nobody accepts it unheard.
          aria-describedby={invented.length > 0 ? warning : undefined}
          onClick={() => {
            onDecide(true);
          }}
          className={`${buttonClass('ghost')} aria-pressed:border-blue aria-pressed:text-blue-strong`}
        >
          Aceitar
        </button>
        <button
          type="button"
          aria-pressed={!accepted}
          onClick={() => {
            onDecide(false);
          }}
          className={buttonClass('ghost')}
        >
          Recusar
        </button>
      </div>
    </li>
  );
}
