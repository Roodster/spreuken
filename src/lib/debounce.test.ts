import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDebouncedSaver } from './debounce';

describe('createDebouncedSaver', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('debounces rapid schedule calls and saves only the latest value on trailing edge', async () => {
    const save = vi.fn<(value: string) => Promise<void>>().mockResolvedValue(undefined);
    const saver = createDebouncedSaver(save, 500);

    saver.schedule('first');
    vi.advanceTimersByTime(300);
    saver.schedule('second');
    vi.advanceTimersByTime(499);
    expect(save).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith('second');
  });

  it('saves immediately on flush and does nothing when nothing is pending', async () => {
    const save = vi.fn<(value: number) => Promise<void>>().mockResolvedValue(undefined);
    const saver = createDebouncedSaver(save, 500);

    await saver.flush();
    expect(save).not.toHaveBeenCalled();

    saver.schedule(42);
    await saver.flush();
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(42);

    await vi.advanceTimersByTimeAsync(1000);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('cancels pending saves without invoking save', async () => {
    const save = vi.fn<(value: string) => Promise<void>>().mockResolvedValue(undefined);
    const saver = createDebouncedSaver(save, 500);

    saver.schedule('pending');
    saver.cancel();
    await vi.advanceTimersByTimeAsync(1000);
    await saver.flush();

    expect(save).not.toHaveBeenCalled();
  });
});
