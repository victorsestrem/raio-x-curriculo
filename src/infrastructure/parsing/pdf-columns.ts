import { fontHeight, type PdfTextRun } from './pdf-lines';

/**
 * Tells whether a PDF page sets its text in two columns, from the position of the text runs.
 *
 * A column is a block of lines that start at the same x, one under the other, with another block
 * of lines beside it that ends before that x. What looks similar but is not a column:
 *
 *   Analista de BI                     mar/2021 – atual   ← on the line of the title it follows
 *   Languages    English, Portuguese                      ← same: a label and its value
 *   •    Painéis de vendas no Power BI                    ← a list marker drawn on its own
 *
 * The column has to be tall enough to be sure; a couple of short lines on the side are not reported.
 * Gives `undefined`, not a guess, for a page with too many runs to measure.
 */
export function hasTwoColumns(runs: readonly PdfTextRun[]): boolean | undefined {
  if (runs.length > MAX_RUNS) return undefined;
  const segments = toSegments(runs);
  return leftEdges(segments).some((edge) => isRightColumn(edge, segments));
}

/** A stretch of a line with no wide gap in it. */
interface Segment {
  text: string;
  readonly left: number;
  right: number;
  readonly y: number;
  readonly height: number;
  /** Comes right after another segment of the same line, as a date after a job title does. */
  readonly continuesLine: boolean;
  /** Another segment of the same line comes right after it, as a value after a label does. */
  isContinued: boolean;
}

/** "•", "–", "1.", "10.", "a)", or any lone character: Word draws some bullets as letters. */
const LIST_MARKER = /^(?:.|[^\p{L}\p{N}]{1,3}|\(?(?:\d{1,3}|\p{L})[.)])$/u;

/** In font heights: a gap this wide is no longer a space between words. */
const WIDE_GAP = 1.5;
/** In font heights: the farthest apart two lines of the same block can be. */
const LINE_SPACING = 2.5;
/** In points: how far from each other lines can start and still be aligned. */
const ALIGNMENT = 3;
/** Lines, one under the other, that each side needs. */
const MIN_COLUMN_LINES = 5;
/** Share of lines that may run across the gap (a page title, a full-width line). */
const MAX_CROSSING = 0.2;
/** A dense page has a few thousand runs; one with more is not a resume, and is not measured. */
const MAX_RUNS = 20_000;
/** Only the edges where most lines start are tried, so the work stays bounded on any page. */
const MAX_EDGES = 8;

function toSegments(runs: readonly PdfTextRun[]): Segment[] {
  const segments: Segment[] = [];
  for (const run of runs) {
    const [, skew = 0, , , left, y] = run.transform ?? [];
    // Blank runs only fill gaps, and text on its side is decoration.
    if (left === undefined || y === undefined || skew !== 0 || run.str.trim() === '') continue;

    const height = fontHeight(run);
    const right = left + (run.width ?? 0);
    const last = segments.at(-1);
    const sameLine = last !== undefined && Math.abs(last.y - y) <= height / 2;
    if (sameLine && left >= last.left && left - last.right <= height * WIDE_GAP) {
      last.right = Math.max(last.right, right);
      last.text += run.str;
    } else {
      const continuesLine = sameLine && left > last.left;
      if (continuesLine) last.isContinued = true;
      segments.push({ text: run.str, left, right, y, height, continuesLine, isContinued: false });
    }
  }
  return segments;
}

/** Groups of segments that start at the same x, largest first. */
function leftEdges(segments: readonly Segment[]): Segment[][] {
  const groups: Segment[][] = [];
  for (const segment of [...segments].sort((a, b) => a.left - b.left)) {
    const group = groups.at(-1);
    if (group?.[0] && segment.left - group[0].left <= ALIGNMENT) group.push(segment);
    else groups.push([segment]);
  }
  return groups.sort((a, b) => b.length - a.length).slice(0, MAX_EDGES);
}

function isRightColumn(edge: readonly Segment[], segments: readonly Segment[]): boolean {
  const column = edge.filter((segment) => !segment.continuesLine);
  const [first] = column;
  if (!first || stackedLines(column) < MIN_COLUMN_LINES) return false;
  // Same start and same end on every line: right-aligned dates of the same width, not text.
  if (column.every((line) => Math.abs(line.right - first.right) <= ALIGNMENT)) return false;

  let [left, top, bottom] = [first.left, first.y, first.y];
  for (const line of column) {
    left = Math.min(left, line.left);
    top = Math.max(top, line.y + line.height);
    bottom = Math.min(bottom, line.y - line.height);
  }
  const level = segments.filter((line) => line.y <= top && line.y >= bottom);
  // Markers and labels belong to the text after them; only lines of their own make a column.
  const beside = level.filter(
    (line) => line.right < left && !line.isContinued && !LIST_MARKER.test(line.text.trim()),
  );
  const crossing = level.filter((line) => line.left < left && line.right > left + ALIGNMENT);
  return stackedLines(beside) >= MIN_COLUMN_LINES && crossing.length <= level.length * MAX_CROSSING;
}

/** Lines that sit right under another line of the group, plus the one on top. */
function stackedLines(group: readonly Segment[]): number {
  if (group.length === 0) return 0;
  const sorted = [...group].sort((a, b) => b.y - a.y);
  return (
    1 +
    sorted.filter((line, index) => {
      const above = sorted[index - 1];
      if (!above) return false;
      const drop = above.y - line.y;
      return drop > line.height / 2 && drop <= line.height * LINE_SPACING;
    }).length
  );
}
