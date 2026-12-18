import { ResumeParseError } from '../../application/ports/resume-parser';

/**
 * Runs `work` with a time limit. When time runs out, `stop` is called (to terminate the worker
 * doing the reading) and the promise rejects with a `timeout` error. A file built to hang the
 * reader, such as a compression bomb, is stopped instead of freezing the tab.
 */
export async function withDeadline<T>(
  work: Promise<T>,
  timeoutMs: number,
  stop: () => void,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      stop();
      reject(new ResumeParseError('timeout'));
    }, timeoutMs);
  });
  try {
    return await Promise.race([work, expired]);
  } finally {
    clearTimeout(timer);
  }
}
