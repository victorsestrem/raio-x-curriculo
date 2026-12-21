import type { ExportReview } from '../application/export-resume';
import type { ResumeFormat } from '../application/resume-formats';

/** "modelo Brasil", "modelo EUA": the same names as in the format picker. */
export const FORMAT_LABELS: Readonly<Record<ResumeFormat, string>> = { BR: 'Brasil', US: 'EUA' };

export const FORMAT_NOTE: Readonly<Record<ResumeFormat, string>> = {
  BR: 'Títulos em português, folha A4. O texto é o do seu currículo, sem mudar nada.',
  US: 'Títulos em inglês, folha Carta. O texto é o do seu currículo: não traduzimos nada.',
};

const FIELD_LABEL: Readonly<Record<ExportReview['removed'][number]['field'], string>> = {
  photo: 'foto',
  age: 'idade',
  birthDate: 'data de nascimento',
  maritalStatus: 'estado civil',
  nationalId: 'RG',
  taxId: 'CPF ou outro número fiscal',
};

/** "O modelo EUA não leva idade nem estado civil: tiramos “35 anos” e “solteira”." */
export function removedMessage(removed: ExportReview['removed'], format: ResumeFormat): string {
  const fields = [...new Set(removed.map(({ field }) => FIELD_LABEL[field]))];
  const texts = [...new Set(removed.map(({ text }) => `“${text}”`))];
  return `O modelo ${FORMAT_LABELS[format]} não leva ${list(fields, 'nem')}: tiramos ${list(texts, 'e')}.`;
}

export const EXPORT_ERROR =
  'Não conseguimos criar o arquivo. Confira a internet, recarregue a página e tente de novo.';

/** Told after the download: the file is fine, but a symbol is not in it. */
export function missingMessage(characters: readonly string[]): string {
  const some = characters.slice(0, 8).join(' ');
  return `O PDF não tem como escrever ${some}, e isso ficou de fora. No Word vai tudo.`;
}

function list(items: readonly string[], last: string): string {
  return items.length < 2
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} ${last} ${items.at(-1) ?? ''}`;
}
