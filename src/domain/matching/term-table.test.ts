import { describe, expect, it } from 'vitest';
import { compactKey, phraseKey, tokenize } from './normalize';
import { TERM_GROUPS } from './term-table';

describe('TERM_GROUPS', () => {
  it('covers the common areas with 60 to 200 groups', () => {
    expect(TERM_GROUPS.length).toBeGreaterThanOrEqual(60);
    expect(TERM_GROUPS.length).toBeLessThanOrEqual(200);
  });

  it('gives every group a unique id and at least one spelling per name', () => {
    const ids = TERM_GROUPS.map((group) => group.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const group of TERM_GROUPS) {
      expect(group.id).not.toBe('');
      for (const spellings of group.names) {
        expect(spellings.every((spelling) => tokenize(spelling).length > 0)).toBe(true);
      }
    }
  });

  it('never lets one spelling belong to two groups', () => {
    const owner = new Map<string, string>();
    const clashes: string[] = [];
    for (const group of TERM_GROUPS) {
      for (const spelling of group.names.flat()) {
        const tokens = tokenize(spelling);
        for (const key of new Set([phraseKey(tokens), compactKey(tokens)])) {
          const previous = owner.get(key);
          if (previous !== undefined && previous !== group.id) {
            clashes.push(`${key}: ${previous} / ${group.id}`);
          }
          owner.set(key, group.id);
        }
      }
    }
    expect(clashes).toEqual([]);
  });

  it('leaves out words too ambiguous to recognize alone', () => {
    const keys = new Set(TERM_GROUPS.flatMap((group) => group.names.flat()).map((s) => s.trim()));
    for (const word of ['r', 'c', 'go', 'sem', 'word', 'lean']) expect(keys.has(word)).toBe(false);
    // Short words that are also ordinary words only appear as exact names ("=React").
    for (const word of ['react', 'ml', 'po', 'ia', 'ai', 'swift']) {
      expect([...keys].some((key) => key.toLowerCase() === word)).toBe(false);
      expect([...keys].some((key) => key.toLowerCase() === `=${word}`)).toBe(true);
    }
  });
});
