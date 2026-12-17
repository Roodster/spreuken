import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  completeDaily,
  createEmptyProgress,
  setKnown,
  setPracticeCount,
  setTheme,
  toggleFavorite,
  touchUpdatedAt,
} from '@/domain/progress';
import { logger } from '@/lib/logger';
import { InMemoryProgressRepository } from '../memory/InMemoryProgressRepository';
import { InMemoryRemoteProgressRepository } from '../memory/InMemoryRemoteProgressRepository';
import { CloudSyncError, StorageUnavailableError } from '../ports';
import { SyncedProgressRepository } from './SyncedProgressRepository';

const NOW_ISO = '2026-06-15T12:00:00.000Z';

function setupSynced(options?: {
  guest?: ReturnType<typeof createEmptyProgress>;
  remote?: Record<string, ReturnType<typeof createEmptyProgress>>;
}) {
  const guestRepo = new InMemoryProgressRepository(options?.guest ?? createEmptyProgress());
  const remoteRepo = new InMemoryRemoteProgressRepository(options?.remote ?? {});
  const userMirrors = new Map<string, InMemoryProgressRepository>();

  const getUserMirror = (uid: string): InMemoryProgressRepository => {
    const existing = userMirrors.get(uid);
    if (existing) {
      return existing;
    }
    const created = new InMemoryProgressRepository();
    userMirrors.set(uid, created);
    return created;
  };

  const synced = new SyncedProgressRepository({
    localGuestRepo: guestRepo,
    remoteRepo,
    createLocalUserRepo: getUserMirror,
  });

  return { guestRepo, remoteRepo, getUserMirror, synced };
}

describe('SyncedProgressRepository', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('uploads guest progress on first sign-in and clears guest storage only after remote save succeeds', async () => {
    let guest = createEmptyProgress();
    guest = setKnown(guest, 'alpha', true);
    guest = setTheme(guest, 'dark');
    guest = touchUpdatedAt(guest, '2026-06-15T10:00:00.000Z');

    const { guestRepo, remoteRepo, getUserMirror, synced } = setupSynced({ guest });

    // First attempt fails remote save -> guest data must NOT be cleared
    remoteRepo.failNextSave();
    const failedResult = await synced.hydrateOnSignIn('uid-1', NOW_ISO);
    expect(failedResult.outcome).toBe('offline-fallback');
    expect(failedResult.didUploadLocalData).toBe(false);
    expect(guestRepo.getSnapshot().known).toEqual(['alpha']);
    expect(synced.isDirty('uid-1')).toBe(true);

    // Retry when online succeeds -> remote saved and guest cleared
    const result = await synced.hydrateOnSignIn('uid-1', NOW_ISO);
    expect(result.outcome).toBe('uploaded-local');
    expect(result.didUploadLocalData).toBe(true);
    expect(result.progress.known).toEqual(['alpha']);
    expect(result.progress.settings.theme).toBe('dark');
    expect(remoteRepo.getSnapshot('uid-1')?.known).toEqual(['alpha']);
    expect(getUserMirror('uid-1').getSnapshot().known).toEqual(['alpha']);
    expect(guestRepo.getSnapshot()).toEqual(createEmptyProgress());
    expect(synced.isDirty('uid-1')).toBe(false);
  });

  it('loads remote progress cleanly when signing in on a device with empty guest progress', async () => {
    let remote = createEmptyProgress();
    remote = setKnown(remote, 'remote-1', true);
    remote = toggleFavorite(remote, 'remote-fav');
    remote = setTheme(remote, 'light');
    remote = setPracticeCount(remote, 20, '2026-06-15T09:00:00.000Z');

    const { remoteRepo, getUserMirror, synced } = setupSynced({
      remote: { 'uid-2': remote },
    });

    const result = await synced.hydrateOnSignIn('uid-2', NOW_ISO);
    expect(result.outcome).toBe('loaded-remote');
    expect(result.didUploadLocalData).toBe(false);
    expect(result.progress).toEqual(remote);
    expect(getUserMirror('uid-2').getSnapshot()).toEqual(remote);
    expect(remoteRepo.saveCalls).toHaveLength(0);
  });

  it('merges local guest and remote progress deterministically when both have data', async () => {
    let guest = createEmptyProgress();
    guest = setKnown(guest, 'local-phrase', true);
    guest = setTheme(guest, 'dark');
    guest = touchUpdatedAt(guest, '2026-06-15T11:30:00.000Z');

    let remote = createEmptyProgress();
    remote = setKnown(remote, 'remote-phrase', true);
    remote = completeDaily(remote, '2026-06-15');
    remote = setPracticeCount(remote, 5, '2026-06-15T08:00:00.000Z');

    const { guestRepo, remoteRepo, getUserMirror, synced } = setupSynced({
      guest,
      remote: { 'uid-3': remote },
    });

    const result = await synced.hydrateOnSignIn('uid-3', NOW_ISO);
    expect(result.outcome).toBe('merged');
    expect(result.didUploadLocalData).toBe(true);
    expect(result.progress.known).toEqual(['local-phrase', 'remote-phrase']);
    expect(result.progress.streak).toEqual({ current: 1, longest: 1, lastDay: '2026-06-15' });
    // Local updatedAt was later than remote, so local settings win
    expect(result.progress.settings).toEqual({
      theme: 'dark',
      practiceCount: 10,
      dailyTypes: ['proverb', 'saying', 'idiom'],
      dailyRegions: [],
    });
    expect(remoteRepo.getSnapshot('uid-3')).toEqual(result.progress);
    expect(getUserMirror('uid-3').getSnapshot()).toEqual(result.progress);
    expect(guestRepo.getSnapshot()).toEqual(createEmptyProgress());
  });

  it('writes locally, marks dirty on offline save, and flushes cleanly once back online', async () => {
    const { remoteRepo, getUserMirror, synced } = setupSynced();
    const progress = touchUpdatedAt(
      setKnown(createEmptyProgress(), 'offline-phrase', true),
      NOW_ISO,
    );

    remoteRepo.setOffline(true);
    await expect(synced.save('uid-4', progress)).rejects.toMatchObject({
      name: 'CloudSyncError',
      reason: 'offline',
    });

    expect(getUserMirror('uid-4').getSnapshot()).toEqual(progress);
    expect(synced.isDirty('uid-4')).toBe(true);
    expect(remoteRepo.getSnapshot('uid-4')).toBeNull();

    // Come back online and flush
    remoteRepo.setOffline(false);
    await synced.save('uid-4', progress);
    expect(synced.isDirty('uid-4')).toBe(false);
    expect(remoteRepo.getSnapshot('uid-4')).toEqual(progress);
  });

  it('cleans up local user mirror on sign-out without deleting remote account data', async () => {
    const remote = touchUpdatedAt(setKnown(createEmptyProgress(), 'kept-in-cloud', true), NOW_ISO);
    const { remoteRepo, getUserMirror, synced } = setupSynced({
      remote: { 'uid-5': remote },
    });

    await synced.hydrateOnSignIn('uid-5', NOW_ISO);
    expect(getUserMirror('uid-5').getSnapshot().known).toEqual(['kept-in-cloud']);

    await synced.cleanupOnSignOut('uid-5');
    expect(getUserMirror('uid-5').getSnapshot()).toEqual(createEmptyProgress());
    expect(synced.isDirty('uid-5')).toBe(false);
    expect(remoteRepo.getSnapshot('uid-5')).toEqual(remote);
    expect(remoteRepo.deleteCalls).toHaveLength(0);
  });

  it('deletes remote cloud document and local mirror on account deletion', async () => {
    const remote = touchUpdatedAt(setKnown(createEmptyProgress(), 'to-delete', true), NOW_ISO);
    const { remoteRepo, getUserMirror, synced } = setupSynced({
      remote: { 'uid-6': remote },
    });

    await synced.hydrateOnSignIn('uid-6', NOW_ISO);
    await synced.deleteAllUserData('uid-6');

    expect(remoteRepo.deleteCalls).toEqual(['uid-6']);
    expect(remoteRepo.getSnapshot('uid-6')).toBeNull();
    expect(getUserMirror('uid-6').getSnapshot()).toEqual(createEmptyProgress());
    expect(synced.isDirty('uid-6')).toBe(false);
  });

  it('refreshes from remote when tab returns and merges newer remote changes', async () => {
    const initial = touchUpdatedAt(
      setKnown(createEmptyProgress(), 'p1', true),
      '2026-06-15T10:00:00.000Z',
    );
    const { remoteRepo, getUserMirror, synced } = setupSynced({
      remote: { 'uid-7': initial },
    });

    await synced.hydrateOnSignIn('uid-7', NOW_ISO);

    // Another device adds p2 and changes theme to dark
    const remoteUpdated = touchUpdatedAt(
      setTheme(setKnown(initial, 'p2', true), 'dark'),
      '2026-06-15T11:00:00.000Z',
    );
    remoteRepo.setSnapshot('uid-7', remoteUpdated);

    const refreshed = await synced.refreshIfStale('uid-7', '2026-06-15T12:05:00.000Z');
    expect(refreshed?.changed).toBe(true);
    expect(refreshed?.progress.known).toEqual(['p1', 'p2']);
    expect(refreshed?.progress.settings.theme).toBe('dark');
    expect(getUserMirror('uid-7').getSnapshot().known).toEqual(['p1', 'p2']);
  });

  it('wraps unknown remote save failures in CloudSyncError with reason error', async () => {
    const { remoteRepo, synced } = setupSynced();
    remoteRepo.failNextSave(new Error('Permission denied'));

    await expect(synced.save('uid-8', createEmptyProgress())).rejects.toBeInstanceOf(
      CloudSyncError,
    );
    expect(synced.isDirty('uid-8')).toBe(true);
  });

  it('completes sign-in hydration and remote save gracefully even when local user mirror storage is unavailable', async () => {
    vi.spyOn(logger, 'warn').mockImplementation(() => undefined);
    const { remoteRepo, getUserMirror, synced } = setupSynced();
    getUserMirror('uid-9').failNextSave(new StorageUnavailableError());

    const result = await synced.hydrateOnSignIn('uid-9', NOW_ISO);
    expect(result.outcome).toBe('uploaded-local');
    expect(remoteRepo.getSnapshot('uid-9')).toEqual(result.progress);

    getUserMirror('uid-9').failNextSave(new StorageUnavailableError());
    const updated = touchUpdatedAt(setKnown(result.progress, 'alpha', true), NOW_ISO);
    await expect(synced.save('uid-9', updated)).resolves.toBeUndefined();
    expect(remoteRepo.getSnapshot('uid-9')).toEqual(updated);
  });
});
