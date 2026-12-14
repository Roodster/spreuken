import { createEmptyProgress, touchUpdatedAt, type Progress } from '@/domain/progress';
import { isProgressEffectivelyEmpty, mergeProgress } from '@/domain/progressMerge';
import { logger } from '@/lib/logger';
import { getStorageItem, removeStorageItem, setStorageItem } from '@/lib/safeStorage';
import {
  LocalProgressRepository,
  getUserProgressStorageKey,
} from '../local/LocalProgressRepository';
import {
  CloudSyncError,
  type CloudSyncErrorReason,
  type ProgressRepository,
  type RemoteProgressRepository,
} from '../ports';

export type HydrateOutcome = 'uploaded-local' | 'loaded-remote' | 'merged' | 'offline-fallback';

export interface HydrateResult {
  readonly progress: Progress;
  readonly outcome: HydrateOutcome;
  readonly didUploadLocalData: boolean;
}

export interface RefreshResult {
  readonly progress: Progress;
  readonly changed: boolean;
}

export interface SyncedProgressRepositoryOptions {
  readonly localGuestRepo: ProgressRepository;
  readonly remoteRepo: RemoteProgressRepository;
  readonly createLocalUserRepo?: (uid: string) => ProgressRepository;
}

/**
 * Returns the localStorage key tracking unsynced offline mutations for a signed-in user.
 */
export function getSyncDirtyStorageKey(uid: string): string {
  return `spreuken:sync-dirty:${uid}`;
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function classifySyncError(error: unknown): CloudSyncErrorReason {
  if (error instanceof CloudSyncError) {
    return error.reason;
  }
  if (isBrowserOffline()) {
    return 'offline';
  }
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { readonly code?: unknown }).code;
    if (code === 'unavailable' || code === 'failed-precondition') {
      return 'offline';
    }
  }
  return 'error';
}

function isSameProgress(a: Progress, b: Progress): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function combineLocalProgress(guest: Progress, mirror: Progress, nowIso: string): Progress {
  const guestEmpty = isProgressEffectivelyEmpty(guest);
  const mirrorEmpty = isProgressEffectivelyEmpty(mirror);
  if (guestEmpty && mirrorEmpty) {
    return createEmptyProgress();
  }
  if (guestEmpty) {
    return mirror;
  }
  if (mirrorEmpty) {
    return guest;
  }
  return mergeProgress(guest, mirror, nowIso);
}

/**
 * Local-first coordinator bridging guest storage, per-user local mirrors, and remote cloud storage.
 */
export class SyncedProgressRepository {
  private readonly localGuestRepo: ProgressRepository;
  private readonly remoteRepo: RemoteProgressRepository;
  private readonly createLocalUserRepo: (uid: string) => ProgressRepository;
  private readonly userRepos = new Map<string, ProgressRepository>();

  public constructor(options: SyncedProgressRepositoryOptions) {
    this.localGuestRepo = options.localGuestRepo;
    this.remoteRepo = options.remoteRepo;
    this.createLocalUserRepo =
      options.createLocalUserRepo ??
      ((uid: string): ProgressRepository =>
        new LocalProgressRepository(getUserProgressStorageKey(uid)));
  }

  public isDirty(uid: string): boolean {
    return getStorageItem(getSyncDirtyStorageKey(uid)) === '1';
  }

  public async saveLocalMirror(uid: string, progress: Progress): Promise<void> {
    await this.getUserRepo(uid).save(progress);
  }

  public async loadLocalMirror(uid: string): Promise<Progress> {
    return this.getUserRepo(uid).load();
  }

  /**
   * Hydrates a signed-in user's progress by reconciling guest data, user mirror, and remote cloud
   * state. Guest storage is only cleared after remote persistence succeeds.
   */
  public async hydrateOnSignIn(uid: string, nowIso: string): Promise<HydrateResult> {
    const userRepo = this.getUserRepo(uid);
    const [guestProgress, mirrorProgress] = await Promise.all([
      this.localGuestRepo.load(),
      userRepo.load(),
    ]);

    const guestEmpty = isProgressEffectivelyEmpty(guestProgress);
    const mirrorEmpty = isProgressEffectivelyEmpty(mirrorProgress);
    const wasDirty = this.isDirty(uid);
    const effectiveLocal = combineLocalProgress(guestProgress, mirrorProgress, nowIso);

    let remoteProgress: Progress | null;
    try {
      remoteProgress = await this.remoteRepo.load(uid);
    } catch (error: unknown) {
      if (classifySyncError(error) !== 'offline') {
        logger.error('Cloud progress sync failed during sign-in hydration', error);
      }
      await this.trySaveLocalMirror(userRepo, effectiveLocal);
      if (!guestEmpty || wasDirty) {
        this.markDirty(uid);
      }
      return { progress: effectiveLocal, outcome: 'offline-fallback', didUploadLocalData: false };
    }

    if (remoteProgress === null) {
      const toUpload = touchUpdatedAt(effectiveLocal, effectiveLocal.updatedAt ?? nowIso);
      await this.trySaveLocalMirror(userRepo, toUpload);
      try {
        await this.remoteRepo.save(uid, toUpload);
        this.clearDirty(uid);
        await this.localGuestRepo.clear?.();
        return { progress: toUpload, outcome: 'uploaded-local', didUploadLocalData: !guestEmpty };
      } catch (error: unknown) {
        if (classifySyncError(error) !== 'offline') {
          logger.error('Cloud progress sync failed during sign-in hydration', error);
        }
        this.markDirty(uid);
        return { progress: toUpload, outcome: 'offline-fallback', didUploadLocalData: false };
      }
    }

    const hasPendingLocal = !guestEmpty || (wasDirty && !mirrorEmpty);
    if (!hasPendingLocal) {
      await this.trySaveLocalMirror(userRepo, remoteProgress);
      this.clearDirty(uid);
      return { progress: remoteProgress, outcome: 'loaded-remote', didUploadLocalData: false };
    }

    const merged = mergeProgress(effectiveLocal, remoteProgress, nowIso);
    await this.trySaveLocalMirror(userRepo, merged);
    try {
      await this.remoteRepo.save(uid, merged);
      this.clearDirty(uid);
      await this.localGuestRepo.clear?.();
      return { progress: merged, outcome: 'merged', didUploadLocalData: !guestEmpty };
    } catch (error: unknown) {
      if (classifySyncError(error) !== 'offline') {
        logger.error('Cloud progress sync failed during sign-in hydration', error);
      }
      this.markDirty(uid);
      return { progress: merged, outcome: 'offline-fallback', didUploadLocalData: false };
    }
  }

  /**
   * Writes progress to the user's local mirror first (best effort), then persists to remote storage.
   * Marks the user dirty and throws a typed CloudSyncError when remote save fails.
   */
  public async save(uid: string, progress: Progress): Promise<void> {
    await this.trySaveLocalMirror(this.getUserRepo(uid), progress);

    try {
      await this.remoteRepo.save(uid, progress);
      this.clearDirty(uid);
    } catch (error: unknown) {
      this.markDirty(uid);
      const reason = classifySyncError(error);
      throw new CloudSyncError(
        reason,
        reason === 'offline' ? 'Device is offline' : 'Cloud progress sync failed',
        { cause: error },
      );
    }
  }

  /**
   * Fetches remote progress and merges cleanly when remote differs or local has dirty edits.
   */
  public async refreshIfStale(uid: string, nowIso: string): Promise<RefreshResult | null> {
    const userRepo = this.getUserRepo(uid);
    const local = await userRepo.load();
    const remote = await this.remoteRepo.load(uid);

    if (remote === null) {
      if (this.isDirty(uid)) {
        await this.save(uid, local);
      }
      return null;
    }

    if (this.isDirty(uid)) {
      const merged = mergeProgress(local, remote, nowIso);
      await this.save(uid, merged);
      return { progress: merged, changed: !isSameProgress(local, merged) };
    }

    if (isSameProgress(local, remote)) {
      return { progress: local, changed: false };
    }

    const merged = mergeProgress(local, remote, remote.updatedAt ?? nowIso);
    await this.trySaveLocalMirror(userRepo, merged);

    if (!isSameProgress(merged, remote)) {
      await this.save(uid, merged);
    }

    return { progress: merged, changed: !isSameProgress(local, merged) };
  }

  /**
   * Removes the signed-in user's local mirror and dirty flag without touching cloud data.
   */
  public async cleanupOnSignOut(uid: string): Promise<void> {
    await this.getUserRepo(uid).clear?.();
    this.clearDirty(uid);
    this.userRepos.delete(uid);
  }

  /**
   * Deletes the user's cloud document first, then clears the local mirror and dirty flag.
   */
  public async deleteAllUserData(uid: string): Promise<void> {
    await this.remoteRepo.delete(uid);
    await this.getUserRepo(uid).clear?.();
    this.clearDirty(uid);
    this.userRepos.delete(uid);
  }

  private getUserRepo(uid: string): ProgressRepository {
    const existing = this.userRepos.get(uid);
    if (existing) {
      return existing;
    }
    const created = this.createLocalUserRepo(uid);
    this.userRepos.set(uid, created);
    return created;
  }

  private async trySaveLocalMirror(
    userRepo: ProgressRepository,
    progress: Progress,
  ): Promise<void> {
    try {
      await userRepo.save(progress);
    } catch (error: unknown) {
      logger.warn('Local user progress mirror is unavailable; continuing with cloud sync.', error);
    }
  }

  private markDirty(uid: string): void {
    setStorageItem(getSyncDirtyStorageKey(uid), '1');
  }

  private clearDirty(uid: string): void {
    removeStorageItem(getSyncDirtyStorageKey(uid));
  }
}
