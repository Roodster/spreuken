import { createEmptyProgress, type Progress } from '@/domain/progress';
import { logger } from '@/lib/logger';
import { getStorageItem, removeStorageItem, setStorageItem } from '@/lib/safeStorage';
import { StorageUnavailableError, type ProgressRepository } from '../ports';
import { parseProgress } from '../progressSchema';

export const PROGRESS_STORAGE_KEY = 'spreuken:progress:v1';

/**
 * Returns the localStorage key used to mirror a signed-in user's progress document.
 */
export function getUserProgressStorageKey(uid: string): string {
  return `spreuken:progress:user:${uid}:v2`;
}

export class LocalProgressRepository implements ProgressRepository {
  private readonly storageKey: string;

  public constructor(storageKey: string = PROGRESS_STORAGE_KEY) {
    this.storageKey = storageKey;
  }

  public load(): Promise<Progress> {
    const raw = getStorageItem(this.storageKey);
    if (raw === null) {
      return Promise.resolve(createEmptyProgress());
    }

    try {
      const parsedJson: unknown = JSON.parse(raw);
      const { progress, wasValid } = parseProgress(parsedJson);
      if (!wasValid) {
        logger.warn('Stored progress failed schema validation; resetting to empty progress.');
      }
      return Promise.resolve(progress);
    } catch (error) {
      logger.warn('Stored progress contains corrupt JSON; resetting to empty progress.', error);
      return Promise.resolve(createEmptyProgress());
    }
  }

  public save(progress: Progress): Promise<void> {
    const ok = setStorageItem(this.storageKey, JSON.stringify(progress));
    if (!ok) {
      return Promise.reject(new StorageUnavailableError());
    }
    return Promise.resolve();
  }

  public clear(): Promise<void> {
    removeStorageItem(this.storageKey);
    return Promise.resolve();
  }
}
