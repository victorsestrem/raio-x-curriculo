import type { InventedTerm, RewriteErrorCode } from '../application/rewrite-resume';

/** What went wrong with the AI, and what the user can do about it. */
export const AI_ERRORS: Readonly<Record<RewriteErrorCode, string>> = {
  cancelled: 'A entrada na OpenRouter foi cancelada.',
  'popup-blocked':
    'O navegador bloqueou a janela da OpenRouter. Permita janelas deste site e tente de novo.',
  denied: 'A OpenRouter recusou o acesso. Conecte de novo.',
  'rate-limited':
    'Você chegou ao limite grátis da OpenRouter. Tente mais tarde ou use “Copiar o pedido”.',
  'no-model':
    'Nenhum modelo grátis que não guarda o seu texto está livre agora. Tente mais tarde ou use “Copiar o pedido”.',
  'no-credit':
    'A sua conta da OpenRouter está com saldo negativo, e assim ela recusa até os modelos grátis. Acerte o saldo lá ou use “Copiar o pedido”.',
  timeout: 'A IA demorou demais para responder. Tente de novo.',
  unavailable: 'Não deu para falar com a OpenRouter. Confira a internet e tente de novo.',
  'bad-answer':
    'A resposta não veio no formato pedido. Peça de novo à IA, ou cole a resposta inteira, das chaves { a }.',
};

/** "Esta frase perdeu: 1.500.000, Souza." */
export function lostMessage(terms: readonly InventedTerm[]): string {
  return `Esta frase perdeu: ${terms.map(({ text }) => text).join(', ')}.`;
}

/** "Confira antes de aceitar: “40%” e “Tableau” não estão no seu currículo." */
export function inventedMessage(terms: readonly InventedTerm[]): string {
  const quoted = terms.map(({ text }) => `“${text}”`);
  const list =
    quoted.length > 1 ? `${quoted.slice(0, -1).join(', ')} e ${quoted.at(-1) ?? ''}` : quoted[0];
  const verb = quoted.length > 1 ? 'não estão' : 'não está';
  return `Confira antes de aceitar: ${list ?? ''} ${verb} no seu currículo.`;
}
