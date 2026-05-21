/** Sleeps for the given milliseconds. Non-blocking. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Wraps a Promise with a minimum duration delay. */
export async function delayPromise<T>(promise: Promise<T>, ms: number): Promise<T> {
  const [result] = await Promise.all([promise, sleep(ms)]);
  return result;
}

/** Defers an async callback so it runs on the microtask queue without blocking. */
export function defer(callback: () => Promise<unknown>): void {
  queueMicrotask(() => {
    callback().catch((err) => {
      // eslint-disable-next-line no-console
      console.error('defer error:', err);
    });
  });
}
