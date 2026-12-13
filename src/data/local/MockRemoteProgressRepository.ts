import type { Progress } from '@/domain/progress';
import { logger } from '@/lib/logger';
import { getStorageItem, removeStorageItem, setStorageItem } from '@/lib/safeStorage';
import { CloudSyncError, type RemoteProgressRepository } from '../ports';
import { parseProgress } from '../progressSchema';

/**
 * Returns the localStorage key used by MockRemoteProgressRepository for E2E cloud simulation.
 */
export function getMockCloudStorageKey(uid: string): string {
  return `spreuken:mock-cloud:${uid}:v2`;
}

/**
 * Deterministic localStorage-backed RemoteProgressRepository used only when
 * `VITE_BACKEND=local` and `VITE_AUTH_MODE=mock` (e.g. Playwright E2E).
 */
export class MockRemoteProgressRepository implements RemoteProgressRepository {
  public load(uid: string): Promise<Progress | null> {
    const raw = getStorageItem(getMockCloudStorageKey(uid));
    if (raw === null) {
      return Promise.resolve(null);
    }

    try {
      const parsedJson: unknown = JSON.parse(raw);
      const { progress, wasValid } = parseProgress(parsedJson);
      if (!wasValid) {
        logger.warn('Mock cloud progress failed schema validation; using empty progress.');
      }
      return Promise.resolve(progress);
    } catch (error) {
      logger.warn('Mock cloud progress contains corrupt JSON; ignoring document.', error);
      return Promise.resolve(null);
    }
  }

  public save(uid: string, progress: Progress): Promise<void> {
    const ok = setStorageItem(getMockCloudStorageKey(uid), JSON.stringify(progress));
    if (!ok) {
      return Promise.reject(new CloudSyncError('error', 'Unable to write mock cloud storage'));
    }
    return Promise.resolve();
  }

  public delete(uid: string): Promise<void> {
    removeStorageItem(getMockCloudStorageKey(uid));
    return Promise.resolve();
  }
}
