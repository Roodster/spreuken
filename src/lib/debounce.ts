export interface DebouncedSaver<T> {
  schedule(value: T): void;
  flush(): Promise<void>;
  cancel(): void;
}

/**
 * Creates a trailing-edge debounced async saver.
 * `flush()` cancels any pending timer and immediately saves the latest scheduled value.
 */
export function createDebouncedSaver<T>(
  save: (value: T) => Promise<void>,
  delayMs: number,
): DebouncedSaver<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let hasPending = false;
  let pendingValue: T | undefined;

  const clearTimer = (): void => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const flush = async (): Promise<void> => {
    clearTimer();
    if (!hasPending) {
      return;
    }
    const valueToSave = pendingValue as T;
    hasPending = false;
    pendingValue = undefined;
    await save(valueToSave);
  };

  const schedule = (value: T): void => {
    pendingValue = value;
    hasPending = true;
    clearTimer();
    timer = setTimeout(() => {
      timer = null;
      void flush();
    }, delayMs);
  };

  const cancel = (): void => {
    clearTimer();
    hasPending = false;
    pendingValue = undefined;
  };

  return { schedule, flush, cancel };
}
