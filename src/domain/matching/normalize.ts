import { fold } from '../resume/text';

/**
 * Turning text into comparable tokens. Matching never compares raw text: "Power BI", "power-bi"
 * and "PowerBI", or "Painéis" and "painel", must meet on the same key.
 */

/** A word of the text, with where it sits (for the highlighter) and its comparable form. */
export interface Token {
  /** Exactly as written: "Power", "C#", "Node.js". */
  readonly raw: string;
  /** Lowercase, no accents, singular: "power", "c#", "node.js". */
  readonly key: string;
  readonly start: number;
  readonly end: number;
}

/**
 * A token starts with a letter or digit and goes on through letters, digits, `+` and `#`
 * ("C++", "C#"). A dot stays only between two letters or digits ("Node.js", "ASP.NET"), so the
 * full stop at the end of a sentence is never part of a word. A dot may also start a word when
 * it follows a space or the start of the line and comes before a letter (".NET"), never after
 * other punctuation ("etc...Python" stays "Python"). Each character is looked at once: the
 * alternatives cannot both match, so there is no backtracking on long input.
 */
const TOKEN =
  /(?:(?<![^\s(/,;:])\.(?=\p{L}))?[\p{L}\p{N}](?:[\p{L}\p{N}+#]|\.(?=[\p{L}\p{N}]))*/gu;

export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (const match of text.matchAll(TOKEN)) {
    const raw = match[0];
    tokens.push({
      raw,
      key: normalizeWord(raw),
      start: match.index,
      end: match.index + raw.length,
    });
  }
  return tokens;
}

/** Lowercase, without accents and in the singular: "Painéis" → "painel", "Dashboards" → "dashboard". */
export function normalizeWord(word: string): string {
  return singularize(fold(word));
}

/**
 * Simple plural rules for Portuguese and English, applied to both sides of the comparison, so
 * the exact stem does not matter as long as both sides get the same one ("vendas" and "venda"
 * both become "venda"). Words with digits or symbols ("c++", "s3") and short words ("aws", "sas")
 * are left alone.
 */
export function singularize(word: string): string {
  if (word.length < 4 || !/^[a-z]+$/.test(word)) return word;
  if (word.endsWith('coes')) return `${word.slice(0, -4)}cao`; // negociações → negociação
  if (word.endsWith('oes')) return `${word.slice(0, -3)}ao`; // opções → opção
  if (word.length >= 5 && word.endsWith('ais')) return `${word.slice(0, -3)}al`; // gerenciais
  if (word.length >= 5 && word.endsWith('eis')) return `${word.slice(0, -3)}el`; // painéis
  if (word.endsWith('ores')) return word.slice(0, -2); // gestores → gestor
  if (word.endsWith('ies')) return `${word.slice(0, -3)}y`; // companies → company
  if (/(?:ss|us|is)$/.test(word)) return word; // business, status, analysis
  if (word.endsWith('s')) return word.slice(0, -1);
  return word;
}

/** The key of a phrase: its token keys joined by one space. "Excel Avançado" → "excel avancado". */
export function phraseKey(tokens: readonly Pick<Token, 'key'>[]): string {
  return tokens.map((token) => token.key).join(' ');
}

/**
 * The same phrase with no spaces and no inner dots: "Power BI" → "powerbi", "Node.js" →
 * "nodejs". Used so a resume that writes a name glued together still meets the spaced form.
 * A leading dot stays (".net" is not the word "net").
 */
export function compactKey(tokens: readonly Pick<Token, 'key'>[]): string {
  return tokens.map((token) => token.key.replace(/(?!^)\./gu, '')).join('');
}
