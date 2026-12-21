import { findDateRange } from '../resume/dates';
import { splitSections } from '../resume/sections';
import { fold } from '../resume/text';
import { joinWrappedLines } from '../resume/wrapped-lines';
import { cleanText, type BuiltDocument } from './resume-document';

/** Words the reader drops on purpose: "at" between title and company, labels of contact and dates. */
const DROPPED_ON_PURPOSE = new Set(
  (
    'at na no http https www e mail email tel telefone fone cel celular whatsapp whats app phone ' +
    'mobile cell linkedin github gitlab behance portfolio site website contato contact cidade ' +
    'location localizacao periodo period data datas date dates'
  ).split(' '),
);

/**
 * The safety net of the download: lines of the original with a word that is nowhere in the document
 * nor in what was removed on purpose. The reading rules are heuristics and some layout will always
 * beat them; when that happens, the user is told which lines to check. Dates are left out of the
 * comparison because the document writes them in its own way.
 */
export function findLostLines(
  original: readonly string[],
  { document, removed }: BuiltDocument,
): string[] {
  const kept = new Set([...document.blocks, ...removed].flatMap(({ text }) => wordsOf(text)));
  const { header, sections } = splitSections(original);
  return [header, ...sections.map(({ lines }) => lines)]
    .flatMap((lines) => joinWrappedLines(lines))
    .filter((line) =>
      wordsOf(findDateRange(line)?.rest ?? line).some(
        (word) => !kept.has(word) && !DROPPED_ON_PURPOSE.has(word),
      ),
    );
}

function wordsOf(text: string): string[] {
  return fold(cleanText(text))
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '');
}
