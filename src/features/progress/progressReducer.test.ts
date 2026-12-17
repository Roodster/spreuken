import { describe, expect, it } from 'vitest';
import { createEmptyProgress } from '@/domain/progress';
import { progressReducer, type ProgressState } from './progressReducer';

describe('progressReducer', () => {
  it('transitions loading -> ready and loading -> error', () => {
    const loading: ProgressState = { status: 'loading' };
    const ready = progressReducer(loading, {
      type: 'loadSuccess',
      progress: createEmptyProgress(),
    });
    expect(ready.status).toBe('ready');
    expect(ready.status === 'ready' && ready.syncStatus).toBe('local');
    expect(ready.status === 'ready' && ready.hydrationVersion).toBe(1);

    const failed = progressReducer(loading, {
      type: 'loadError',
      error: new Error('boom'),
    });
    expect(failed.status).toBe('error');

    const reloaded = progressReducer(failed, { type: 'loadStart' });
    expect(reloaded).toEqual({ status: 'loading' });
  });

  it('applies all domain transitions, preserves settings on reset, and handles sync actions', () => {
    let state: ProgressState = {
      status: 'ready',
      progress: createEmptyProgress(),
      saveStatus: 'idle',
      syncStatus: 'local',
      hydrationVersion: 1,
    };

    state = progressReducer(state, {
      type: 'setKnown',
      phraseId: 'a',
      known: true,
      updatedAt: '2026-06-01T10:00:00.000Z',
    });
    expect(state.status === 'ready' && state.progress.known).toEqual(['a']);
    expect(state.status === 'ready' && state.progress.updatedAt).toBe('2026-06-01T10:00:00.000Z');
    expect(progressReducer(state, { type: 'setKnown', phraseId: 'a', known: true })).toBe(state);

    state = progressReducer(state, { type: 'toggleFavorite', phraseId: 'a' });
    expect(state.status === 'ready' && state.progress.favorites).toEqual(['a']);

    state = progressReducer(state, { type: 'markSeen', phraseId: 'a', dateKey: '2026-06-01' });
    expect(state.status === 'ready' && state.progress.seen).toEqual({ a: '2026-06-01' });

    state = progressReducer(state, { type: 'completeDaily', dateKey: '2026-06-01' });
    expect(state.status === 'ready' && state.progress.streak.current).toBe(1);

    state = progressReducer(state, { type: 'setTheme', theme: 'dark' });
    expect(state.status === 'ready' && state.progress.settings.theme).toBe('dark');

    state = progressReducer(state, { type: 'setPracticeCount', count: 20 });
    expect(state.status === 'ready' && state.progress.settings.practiceCount).toBe(20);
    expect(progressReducer(state, { type: 'setPracticeCount', count: 20 })).toBe(state);

    state = progressReducer(state, { type: 'setDailyTypes', types: ['idiom', 'proverb'] });
    expect(state.status === 'ready' && state.progress.settings.dailyTypes).toEqual([
      'proverb',
      'idiom',
    ]);
    expect(progressReducer(state, { type: 'setDailyTypes', types: [] })).toBe(state);

    state = progressReducer(state, { type: 'setDailyRegions', regions: ['be'] });
    expect(state.status === 'ready' && state.progress.settings.dailyRegions).toEqual(['be']);
    expect(progressReducer(state, { type: 'setDailyRegions', regions: ['be'] })).toBe(state);

    state = progressReducer(state, {
      type: 'pinDaily',
      pin: { dateKey: '2026-06-01', phraseId: 'a' },
    });
    expect(state.status === 'ready' && state.progress.daily?.phraseId).toBe('a');

    state = progressReducer(state, {
      type: 'resetProgress',
      updatedAt: '2026-06-02T08:00:00.000Z',
    });
    expect(state.status === 'ready' && state.progress).toEqual({
      ...createEmptyProgress(),
      settings: {
        theme: 'dark',
        practiceCount: 20,
        dailyTypes: ['proverb', 'idiom'],
        dailyRegions: ['be'],
      },
      updatedAt: '2026-06-02T08:00:00.000Z',
    });

    state = progressReducer(state, { type: 'saveStart' });
    expect(state.status === 'ready' && state.saveStatus).toBe('saving');
    state = progressReducer(state, { type: 'saveError' });
    expect(state.status === 'ready' && state.saveStatus).toBe('error');
    state = progressReducer(state, { type: 'saveSuccess' });
    expect(state.status === 'ready' && state.saveStatus).toBe('idle');

    state = progressReducer(state, { type: 'syncStatusChange', syncStatus: 'syncing' });
    expect(state.status === 'ready' && state.syncStatus).toBe('syncing');

    const replaced = progressReducer(state, {
      type: 'replaceProgress',
      progress: createEmptyProgress(),
      syncStatus: 'synced',
    });
    expect(replaced.status === 'ready' && replaced.syncStatus).toBe('synced');
    expect(replaced.status === 'ready' && replaced.hydrationVersion).toBe(2);
  });

  it('ignores domain actions while loading', () => {
    const loading: ProgressState = { status: 'loading' };
    expect(progressReducer(loading, { type: 'setKnown', phraseId: 'a', known: true })).toBe(
      loading,
    );
  });
});
