import { expect, it } from 'vitest';
import { readFontCoverage } from './font-coverage';
import { bold, regular } from './pdf-fonts';

const bytes = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

it.each([
  ['regular', regular],
  ['bold', bold],
])('the %s font has what resumes in Portuguese and English use', (_name, font) => {
  const canDraw = readFontCoverage(bytes(font));
  const has = (text: string) => [...text].filter((c) => !canDraw(c.codePointAt(0) ?? 0));
  expect(has('AZaz09 áàâãéêíóôõúüç ÁÀÂÃÉÊÍÓÔÕÚÜÇ ñŁőž Привет ΑΩ •–—“”‘’…ºª°€£%&@#+/|≥≤±×')).toEqual(
    [],
  );
  expect(has('→✓数🙂')).toEqual(['→', '✓', '数', '🙂']);
});

it('refuses a font with no character map', () => {
  expect(() => readFontCoverage(new Uint8Array(12))).toThrow('no Unicode character map');
});
