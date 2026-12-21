/**
 * Rebuilds lines from the text runs pdf.js returns for a page.
 *
 * pdf.js marks the end of a line with `hasEOL`. Runs on the same line may come without the space
 * between them, so a space is added when there is a visible gap. Runs are kept in content order
 * (not sorted by position): in a two-column resume that keeps each column's text together.
 */
export interface PdfTextRun {
  readonly str: string;
  readonly hasEOL?: boolean;
  /** [scaleX, skewY, skewX, scaleY, x, y], as in pdf.js `TextItem.transform`. */
  readonly transform?: readonly number[];
  readonly width?: number;
  readonly height?: number;
}

/** A gap wider than this share of the font height is a space between words. */
const SPACE_GAP = 0.2;
/** A vertical move larger than this share of the font height starts a new line. */
const LINE_MOVE = 0.5;

export function runsToLines(runs: readonly PdfTextRun[]): string[] {
  const lines: string[] = [];
  let line = '';
  // Kept apart: looking at the end of `line` on every run would walk the whole line each time.
  let lastCharacter = '';
  let previous: PdfTextRun | undefined;

  const flush = () => {
    const text = line.replace(/\s+/g, ' ').trim();
    if (text !== '') lines.push(text);
    line = '';
    lastCharacter = '';
    previous = undefined;
  };

  for (const run of runs) {
    if (previous && movedToNewLine(previous, run)) flush();
    if (previous && needsSpace(previous, run, lastCharacter)) line += ' ';
    line += run.str;
    lastCharacter = run.str.at(-1) ?? lastCharacter;
    previous = run.str === '' ? previous : run;
    if (run.hasEOL) flush();
  }
  flush();
  return lines;
}

function movedToNewLine(previous: PdfTextRun, run: PdfTextRun): boolean {
  const y0 = previous.transform?.[5];
  const y1 = run.transform?.[5];
  if (y0 === undefined || y1 === undefined || run.str === '') return false;
  return Math.abs(y1 - y0) > fontHeight(previous) * LINE_MOVE;
}

function needsSpace(previous: PdfTextRun, run: PdfTextRun, lastCharacter: string): boolean {
  if (run.str === '' || /\s/.test(lastCharacter) || /^\s/.test(run.str)) return false;
  const x0 = previous.transform?.[4];
  const x1 = run.transform?.[4];
  if (x0 === undefined || x1 === undefined || previous.width === undefined) return false;
  return x1 - (x0 + previous.width) > fontHeight(previous) * SPACE_GAP;
}

export function fontHeight(run: PdfTextRun): number {
  return run.height && run.height > 0 ? run.height : Math.abs(run.transform?.[3] ?? 10);
}
