import type { Progress } from '@/domain/progress';
import { CloudSyncError, type RemoteProgressRepository } from '../ports';

export interface RemoteSaveCall {
  readonly uid: string;
  readonly progress: Progress;
}

/**
 * In-memory RemoteProgressRepository for deterministic Vitest unit and integration tests.
 */
export class InMemoryRemoteProgressRepository implements RemoteProgressRepository {
  private readonly docs = new Map<string, Progress>();
  private offline = false;
  private nextLoadError: Error | null = null;
  private nextSaveError: Error | null = null;
  private nextDeleteError: Error | null = null;

  public readonly loadCalls: string[] = [];
  public readonly saveCalls: RemoteSaveCall[] = [];
  public readonly deleteCalls: string[] = [];

  public constructor(initial: Readonly<Record<string, Progress>> = {}) {
    for (const [uid, progress] of Object.entries(initial)) {
      this.docs.set(uid, progress);
    }
  }

  public setOffline(offline: boolean): void {
    this.offline = offline;
  }

  public failNextLoad(error: Error = new CloudSyncError('error', 'Simulated load failure')): void {
    this.nextLoadError = error;
  }

  public failNextSave(error: Error = new CloudSyncError('error', 'Simulated save failure')): void {
    this.nextSaveError = error;
  }

  public failNextDelete(
    error: Error = new CloudSyncError('error', 'Simulated delete failure'),
  ): void {
    this.nextDeleteError = error;
  }

  public getSnapshot(uid: string): Progress | null {
    return this.docs.get(uid) ?? null;
  }

  public setSnapshot(uid: string, progress: Progress): void {
    this.docs.set(uid, progress);
  }

  public load(uid: string): Promise<Progress | null> {
    this.loadCalls.push(uid);
    if (this.nextLoadError) {
      const error = this.nextLoadError;
      this.nextLoadError = null;
      return Promise.reject(error);
    }
    if (this.offline) {
      return Promise.reject(new CloudSyncError('offline'));
    }
    return Promise.resolve(this.docs.get(uid) ?? null);
  }

  public save(uid: string, progress: Progress): Promise<void> {
    this.saveCalls.push({ uid, progress });
    if (this.nextSaveError) {
      const error = this.nextSaveError;
      this.nextSaveError = null;
      return Promise.reject(error);
    }
    if (this.offline) {
      return Promise.reject(new CloudSyncError('offline'));
    }
    this.docs.set(uid, progress);
    return Promise.resolve();
  }

  public delete(uid: string): Promise<void> {
    this.deleteCalls.push(uid);
    if (this.nextDeleteError) {
      const error = this.nextDeleteError;
      this.nextDeleteError = null;
      return Promise.reject(error);
    }
    if (this.offline) {
      return Promise.reject(new CloudSyncError('offline'));
    }
    this.docs.delete(uid);
    return Promise.resolve();
  }
}
