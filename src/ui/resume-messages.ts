import type { ResumeReadError, ResumeSummary } from '../application/parse-resume';

/** What the user reads when a resume cannot be read, one message per error code. */
export const PARSE_ERROR_MESSAGES: Readonly<Record<ResumeReadError, string>> = {
  'too-large':
    'Este arquivo passa de 10 MB. Um currículo costuma ser bem menor: confira se escolheu o arquivo certo.',
  'too-long':
    'Este arquivo tem texto demais para um currículo (mais de 200 mil caracteres). Confira se escolheu o arquivo certo.',
  'too-many-pages':
    'Este PDF tem mais de 10 páginas. Um currículo costuma ter 1 ou 2: confira se escolheu o arquivo certo.',
  timeout:
    'A leitura passou de 10 segundos e foi parada. Salve o currículo de novo em PDF ou Word e tente outra vez.',
  unsupported:
    'Este arquivo não é PDF nem Word (.docx). Salve o currículo num desses formatos e tente de novo.',
  'image-only':
    'Este PDF parece uma imagem. Não tem texto para comparar com a vaga; veja abaixo como consertar.',
  unreadable:
    'Não conseguimos ler este arquivo. Ele pode estar danificado, vazio ou protegido por senha.',
};

export const count = (n: number, one: string, many: string) =>
  `${String(n)} ${n === 1 ? one : many}`;

/** "Lemos o currículo de Fulana de Tal: 2 experiências, 1 formação e 7 habilidades." */
export function summaryMessage(summary: ResumeSummary): string {
  const whose = summary.name ? ` de ${summary.name}` : '';
  const parts = [
    count(summary.workCount, 'experiência', 'experiências'),
    count(summary.educationCount, 'formação', 'formações'),
    count(summary.skillCount, 'habilidade', 'habilidades'),
  ];
  return `Lemos o currículo${whose}: ${parts.slice(0, -1).join(', ')} e ${parts.at(-1) ?? ''}.`;
}

/** Text that did not fit a section is kept; the user is told so it does not seem lost. */
export function unclassifiedMessage(summary: ResumeSummary): string | undefined {
  const n = summary.unclassifiedCount;
  if (n === 0) return undefined;
  return n === 1
    ? '1 trecho ficou guardado sem seção; ele entra na análise e no arquivo para baixar.'
    : `${String(n)} trechos ficaram guardados sem seção; eles entram na análise e no arquivo para baixar.`;
}

/** "Este PDF tem mais de 10 páginas. Um currículo…" → the first sentence and the rest. */
export function splitFirstSentence(message: string): readonly [string, string] {
  const end = message.search(/\.\s/u);
  return end === -1 ? [message, ''] : [message.slice(0, end + 1), message.slice(end + 2)];
}
