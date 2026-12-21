import type { BlockKind } from '../../domain/export/resume-document';

/** How each block looks, in points, shared by the Word and the PDF files. */
export interface BlockStyle {
  readonly size: number;
  readonly bold?: boolean;
  readonly color?: string;
  readonly before: number;
  readonly after: number;
}

export const BLOCK_STYLES: Readonly<Record<BlockKind, BlockStyle>> = {
  name: { size: 20, bold: true, before: 0, after: 2 },
  headline: { size: 12, before: 0, after: 4 },
  contact: { size: 10, color: '444444', before: 0, after: 1 },
  section: { size: 12.5, bold: true, before: 13, after: 4 },
  entry: { size: 10.5, bold: true, before: 5, after: 1 },
  dates: { size: 10, color: '444444', before: 0, after: 2 },
  paragraph: { size: 10.5, before: 0, after: 3 },
  bullet: { size: 10.5, before: 0, after: 2 },
};

export const LINE_HEIGHT = 1.15;
export const BULLET = '•';
export const BULLET_INDENT = 12;
/** Width and height in points. */
export const PAGE_SIZES = { A4: [595.28, 841.89], LETTER: [612, 792] } as const;
export const PAGE_MARGIN = 50;
