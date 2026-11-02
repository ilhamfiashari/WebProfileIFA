/**
 * Resolves when `work` settles (either way) or after `ms`, whichever comes
 * first, and never rejects. The timer is cleared and unref'd so it can't hold
 * the process (or a test) open.
 */
export function settleWithin(
  work: Promise<unknown>,
  ms: number,
): Promise<void> {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    timer.unref?.();
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    work.then(done, done);
  });
}
