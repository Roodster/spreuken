import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyProgress, setKnown } from '@/domain/progress';
import { MockRemoteProgressRepository } from './MockRemoteProgressRepository';

describe('MockRemoteProgressRepository', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('persists, loads, and deletes progress in localStorage', async () => {
    const repo = new MockRemoteProgressRepository();
    const doc = setKnown(createEmptyProgress(), 'alpha', true);

    expect(await repo.load('u-1')).toBeNull();
    await repo.save('u-1', doc);
    expect(await repo.load('u-1')).toEqual(doc);

    await repo.delete('u-1');
    expect(await repo.load('u-1')).toBeNull();
  });

  it('falls back to in-memory storage when localStorage is unavailable or throws', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });

    const repo = new MockRemoteProgressRepository();
    const doc = setKnown(createEmptyProgress(), 'beta', true);

    await expect(repo.save('u-2', doc)).resolves.toBeUndefined();
    expect(await repo.load('u-2')).toEqual(doc);

    await repo.delete('u-2');
    expect(await repo.load('u-2')).toBeNull();
  });
});
