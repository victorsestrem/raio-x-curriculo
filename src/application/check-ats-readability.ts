import { checkReadability } from '../domain/ats/check-readability';
import type { ReadDocument } from '../domain/ats/document';
import type { CheckStatus, Finding, FindingCode } from '../domain/ats/finding';

export type { Finding, FindingCode, ReadDocument };

/** The findings by what the user does with them: fix, ignore, or know that nobody looked. */
export interface AtsReport {
  /** Problems first, then warnings. */
  readonly toFix: readonly Finding[];
  readonly fine: readonly Finding[];
  /** Checks this kind of file does not allow. Never counted as fine. */
  readonly notChecked: readonly Finding[];
}

export type CheckAtsReadability = (document: ReadDocument) => AtsReport;

/**
 * Use case: what an applicant tracking system may read wrong in a resume, with no AI and no
 * network. It takes the document as read, so it also works for a PDF made of images, which never
 * becomes a resume. There is no ATS score on purpose: the only score is the match with the job.
 */
export const checkAtsReadability: CheckAtsReadability = (document) => {
  const findings = checkReadability(document);
  const having = (status: CheckStatus) => findings.filter((finding) => finding.status === status);
  return {
    toFix: [...having('problem'), ...having('warning')],
    fine: having('ok'),
    notChecked: having('not-applicable'),
  };
};
