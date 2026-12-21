/**
 * Which characters a TrueType font can draw, read from its `cmap` table (format 4, the one every
 * font has for the first 65,536 characters). A PDF with a character the font lacks shows an empty
 * box and loses the text, and the PDF library does not say so.
 * https://learn.microsoft.com/typography/opentype/spec/cmap
 */
export function readFontCoverage(font: Uint8Array): (codePoint: number) => boolean {
  const view = new DataView(font.buffer, font.byteOffset, font.byteLength);
  const table = findCharacterMap(view);
  const segments = view.getUint16(table + 6) / 2;
  const ends = table + 14;
  const starts = ends + segments * 2 + 2;
  const deltas = starts + segments * 2;
  const offsets = deltas + segments * 2;

  return (codePoint) => {
    for (let index = 0; index < segments; index++) {
      if (codePoint > view.getUint16(ends + index * 2)) continue;
      const start = view.getUint16(starts + index * 2);
      if (codePoint < start) return false;
      const delta = view.getUint16(deltas + index * 2);
      const at = offsets + index * 2;
      const offset = view.getUint16(at);
      const glyph =
        offset === 0 ? codePoint : view.getUint16(at + offset + (codePoint - start) * 2);
      return glyph !== 0 && ((glyph + delta) & 0xffff) !== 0;
    }
    return false;
  };
}

/** The position of the Unicode character map (platform 3, encoding 1) inside the font. */
function findCharacterMap(view: DataView): number {
  const tag = (offset: number) => view.getUint32(offset);
  const tableCount = view.getUint16(4);
  for (let index = 0; index < tableCount; index++) {
    const record = 12 + index * 16;
    if (tag(record) !== CMAP_TAG) continue;
    const cmap = view.getUint32(record + 8);
    for (let entry = 0; entry < view.getUint16(cmap + 2); entry++) {
      const encoding = cmap + 4 + entry * 8;
      const map = cmap + view.getUint32(encoding + 4);
      const isUnicode = view.getUint16(encoding) === 3 && view.getUint16(encoding + 2) === 1;
      if (isUnicode && view.getUint16(map) === 4) return map;
    }
  }
  throw new Error('The font has no Unicode character map');
}

/** "cmap" */
const CMAP_TAG = 0x636d6170;
