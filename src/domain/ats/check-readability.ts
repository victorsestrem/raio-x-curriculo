import { checkContact, checkDates, checkSections, checkTextVolume } from './content-checks';
import type { ReadDocument } from './document';
import type { Finding } from './finding';
import { checkColumns, checkImages, checkPages, checkTables } from './layout-checks';

/** Every check, in the order the screen lists them inside each status. */
const CHECKS: readonly ((document: ReadDocument) => Finding)[] = [
  checkImages,
  checkColumns,
  checkTables,
  checkContact,
  checkSections,
  checkDates,
  checkPages,
  checkTextVolume,
];

/**
 * What an applicant tracking system may read wrong in this resume: one finding per check. There is
 * deliberately no total and no score (docs/adr/0004-ats-readability-checks.md).
 */
export function checkReadability(document: ReadDocument): readonly Finding[] {
  return CHECKS.map((check) => check(document));
}
