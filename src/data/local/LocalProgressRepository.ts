import { createEmptyProgress, type Progress } from '@/domain/progress';
import { logger } from '@/lib/logger';
import { getStorageItem, setStorageItem } from '@/lib/safeStorage';
import { StorageUnavailableError, type ProgressRepository } from '../ports';
import { parseProgress } from '../progressSchema';

export const PROGRESS_STORAGE_KEY = 'spreuken:progress:v1';

export class LocalProgressRepository implements ProgressRepository {
  public load(): Promise<Progress> {
    const raw = getStorageItem(PROGRESS_STORAGE_KEY);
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
    const ok = setStorageItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
    if (!ok) {
      return Promise.reject(new StorageUnavailableError());
    }
    return Promise.resolve();
  }
}
