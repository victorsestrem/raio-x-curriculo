import { afterEach, describe, expect, it, vi } from 'vitest';
import { ResumeParseError } from '../../application/ports/resume-parser';
import { withDeadline } from './deadline';

afterEach(() => {
  vi.useRealTimers();
});

describe('withDeadline', () => {
  it('returns the result when the work ends in time, without stopping it', async () => {
    const stop = vi.fn();
    await expect(withDeadline(Promise.resolve('texto'), 1_000, stop)).resolves.toBe('texto');
    expect(stop).not.toHaveBeenCalled();
  });

  it('rejects with "timeout" and calls stop when time runs out', async () => {
    vi.useFakeTimers();
    const stop = vi.fn();
    const result = withDeadline(new Promise<never>(() => undefined), 10_000, stop);
    const settled = expect(result).rejects.toMatchObject({
      name: 'ResumeParseError',
      code: 'timeout',
    });
    await vi.advanceTimersByTimeAsync(10_000);
    await settled;
    expect(stop).toHaveBeenCalledOnce();
  });

  it('passes the work’s own error through', async () => {
    const failure = new ResumeParseError('too-many-pages');
    await expect(withDeadline(Promise.reject(failure), 1_000, vi.fn())).rejects.toBe(failure);
  });
});
