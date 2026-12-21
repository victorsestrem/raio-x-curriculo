import type { TermImportance } from './job-terms';
import type { TermMatch, TermStatus } from './match';

/**
 * The match score, 0 to 100. The rule is deliberately simple so a person can redo it by hand
 * (docs/adr/0003-match-score.md):
 *
 *   score = floor(100 × Σ weight × credit / Σ weight)
 *
 * - weight: a required term counts twice as much as a nice-to-have one;
 * - credit: have = 1, have under another name = 0.5, missing = 0.
 *
 * Rounding down means 100 only when every term is there by its own name, and anything found
 * at all keeps a perfect score out of reach until the last term is in.
 */
export const IMPORTANCE_WEIGHT: Readonly<Record<TermImportance, number>> = {
  required: 2,
  nice: 1,
};

export const STATUS_CREDIT: Readonly<Record<TermStatus, number>> = {
  have: 1,
  synonym: 0.5,
  missing: 0,
};

/** No terms means there is nothing to score: the caller reports that instead of a number. */
export function computeScore(matches: readonly TermMatch[]): number | undefined {
  let earned = 0;
  let possible = 0;
  for (const { term, status } of matches) {
    const weight = IMPORTANCE_WEIGHT[term.importance];
    // Weights and credits are multiples of 0.5, so these sums are exact in floating point.
    earned += weight * STATUS_CREDIT[status];
    possible += weight;
  }
  if (possible === 0) return undefined;
  return Math.floor((100 * earned) / possible);
}
