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

    const failed = progressReducer(loading, {
      type: 'loadError',
      error: new Error('boom'),
    });
    expect(failed.status).toBe('error');

    const reloaded = progressReducer(failed, { type: 'loadStart' });
    expect(reloaded).toEqual({ status: 'loading' });
  });

  it('applies all domain transitions and preserves state reference when unchanged', () => {
    let state: ProgressState = {
      status: 'ready',
      progress: createEmptyProgress(),
      saveStatus: 'idle',
    };

    state = progressReducer(state, { type: 'setKnown', phraseId: 'a', known: true });
    expect(state.status === 'ready' && state.progress.known).toEqual(['a']);
    expect(progressReducer(state, { type: 'setKnown', phraseId: 'a', known: true })).toBe(state);

    state = progressReducer(state, { type: 'toggleFavorite', phraseId: 'a' });
    expect(state.status === 'ready' && state.progress.favorites).toEqual(['a']);

    state = progressReducer(state, { type: 'markSeen', phraseId: 'a', dateKey: '2026-06-01' });
    expect(state.status === 'ready' && state.progress.seen).toEqual({ a: '2026-06-01' });

    state = progressReducer(state, { type: 'completeDaily', dateKey: '2026-06-01' });
    expect(state.status === 'ready' && state.progress.streak.current).toBe(1);

    state = progressReducer(state, { type: 'setTheme', theme: 'dark' });
    expect(state.status === 'ready' && state.progress.settings.theme).toBe('dark');

    state = progressReducer(state, {
      type: 'pinDaily',
      pin: { dateKey: '2026-06-01', phraseId: 'a' },
    });
    expect(state.status === 'ready' && state.progress.daily?.phraseId).toBe('a');

    state = progressReducer(state, { type: 'resetProgress' });
    expect(state.status === 'ready' && state.progress).toEqual({
      ...createEmptyProgress(),
      settings: { theme: 'dark' },
    });

    state = progressReducer(state, { type: 'saveStart' });
    expect(state.status === 'ready' && state.saveStatus).toBe('saving');
    state = progressReducer(state, { type: 'saveError' });
    expect(state.status === 'ready' && state.saveStatus).toBe('error');
    state = progressReducer(state, { type: 'saveSuccess' });
    expect(state.status === 'ready' && state.saveStatus).toBe('idle');
  });

  it('ignores domain actions while loading', () => {
    const loading: ProgressState = { status: 'loading' };
    expect(progressReducer(loading, { type: 'setKnown', phraseId: 'a', known: true })).toBe(
      loading,
    );
  });
});
