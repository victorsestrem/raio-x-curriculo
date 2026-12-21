import { describe, expect, it } from 'vitest';
import type { JobTerm, TermImportance } from './job-terms';
import type { TermMatch, TermStatus } from './match';
import { computeScore } from './score';

function match(importance: TermImportance, status: TermStatus): TermMatch {
  const term: JobTerm = {
    id: `${importance}-${status}`,
    label: 'x',
    category: 'skill',
    importance,
    group: { id: 'x', category: 'skill', names: [['x']] },
    names: [0],
  };
  return { term, status, occurrences: [] };
}

describe('computeScore', () => {
  it('gives 100 only when every term is there by its own name', () => {
    expect(computeScore([match('required', 'have'), match('nice', 'have')])).toBe(100);
    expect(computeScore([match('required', 'have'), match('nice', 'synonym')])).toBe(83);
  });

  it('gives 0 when nothing is there', () => {
    expect(computeScore([match('required', 'missing'), match('nice', 'missing')])).toBe(0);
  });

  it('weighs required twice as much as nice to have', () => {
    // required have (2) + nice missing (0) of 3 → 66; required missing + nice have → 33.
    expect(computeScore([match('required', 'have'), match('nice', 'missing')])).toBe(66);
    expect(computeScore([match('required', 'missing'), match('nice', 'have')])).toBe(33);
  });

  it('gives half credit for another name', () => {
    expect(computeScore([match('required', 'synonym')])).toBe(50);
    expect(computeScore([match('required', 'synonym'), match('required', 'missing')])).toBe(25);
  });

  it('has nothing to score without terms', () => {
    expect(computeScore([])).toBeUndefined();
  });

  it('returns an integer for any mix', () => {
    const statuses: TermStatus[] = ['have', 'synonym', 'missing'];
    const mix = Array.from({ length: 7 }, (_, i) =>
      match(i % 2 ? 'nice' : 'required', statuses[i % 3] ?? 'missing'),
    );
    const score = computeScore(mix);
    expect(Number.isInteger(score)).toBe(true);
    expect(score).toBeGreaterThan(0);
    expect(score).toBeLessThan(100);
  });
});
