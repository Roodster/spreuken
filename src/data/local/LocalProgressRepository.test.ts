import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyProgress, setKnown } from '@/domain/progress';
import { logger } from '@/lib/logger';
import { StorageUnavailableError } from '../ports';
import { LocalProgressRepository, PROGRESS_STORAGE_KEY } from './LocalProgressRepository';

describe('LocalProgressRepository', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns empty progress when storage is empty and round-trips saved progress', async () => {
    const repo = new LocalProgressRepository();

    expect(await repo.load()).toEqual(createEmptyProgress());

    const updated = setKnown(createEmptyProgress(), 'al-doende-leert-men', true);
    await repo.save(updated);

    expect(await repo.load()).toEqual(updated);
  });

  it('logs a warning and returns empty progress on corrupt JSON or invalid schema', async () => {
    const warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => undefined);
    const repo = new LocalProgressRepository();

    window.localStorage.setItem(PROGRESS_STORAGE_KEY, '{not valid json');
    expect(await repo.load()).toEqual(createEmptyProgress());
    expect(warnSpy).toHaveBeenCalledTimes(1);

    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify({ schemaVersion: 99 }));
    expect(await repo.load()).toEqual(createEmptyProgress());
    expect(warnSpy).toHaveBeenCalledTimes(2);
  });

  it('rejects with StorageUnavailableError when localStorage.setItem throws', async () => {
    const repo = new LocalProgressRepository();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    await expect(repo.save(createEmptyProgress())).rejects.toBeInstanceOf(StorageUnavailableError);
  });
});
