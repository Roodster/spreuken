import type { Progress } from '@/domain/progress';
import { logger } from '@/lib/logger';
import { getStorageItem, removeStorageItem, setStorageItem } from '@/lib/safeStorage';
import type { RemoteProgressRepository } from '../ports';
import { parseProgress } from '../progressSchema';

/**
 * Returns the localStorage key used by MockRemoteProgressRepository for E2E cloud simulation.
 */
export function getMockCloudStorageKey(uid: string): string {
  return `spreuken:mock-cloud:${uid}:v2`;
}

/**
 * Deterministic localStorage-backed RemoteProgressRepository used in local mode and Playwright E2E,
 * with an in-memory fallback when browser localStorage is blocked or quota-exceeded.
 */
export class MockRemoteProgressRepository implements RemoteProgressRepository {
  private readonly memoryFallback = new Map<string, Progress>();

  public load(uid: string): Promise<Progress | null> {
    const raw = getStorageItem(getMockCloudStorageKey(uid));
    if (raw === null) {
      return Promise.resolve(this.memoryFallback.get(uid) ?? null);
    }

    try {
      const parsedJson: unknown = JSON.parse(raw);
      const { progress, wasValid } = parseProgress(parsedJson);
      if (!wasValid) {
        logger.warn('Mock cloud progress failed schema validation; using empty progress.');
      }
      this.memoryFallback.set(uid, progress);
      return Promise.resolve(progress);
    } catch (error) {
      logger.warn('Mock cloud progress contains corrupt JSON; ignoring document.', error);
      return Promise.resolve(this.memoryFallback.get(uid) ?? null);
    }
  }

  public save(uid: string, progress: Progress): Promise<void> {
    this.memoryFallback.set(uid, progress);
    const ok = setStorageItem(getMockCloudStorageKey(uid), JSON.stringify(progress));
    if (!ok) {
      logger.warn(
        'localStorage is unavailable; keeping mock cloud progress in memory for session.',
      );
    }
    return Promise.resolve();
  }

  public delete(uid: string): Promise<void> {
    this.memoryFallback.delete(uid);
    removeStorageItem(getMockCloudStorageKey(uid));
    return Promise.resolve();
  }
}
