import { describe, expect, it } from 'vitest';
import { makePhrases } from '@/test/factories';
import {
  buildSummary,
  createInitialPracticeState,
  isFinished,
  practiceReducer,
} from './practiceReducer';

describe('practiceReducer and buildSummary', () => {
  it('handles flip, answer progression, restart, and finished check', () => {
    const phrases = makePhrases(2);
    const first = phrases[0];
    const second = phrases[1];
    expect(first).toBeDefined();
    expect(second).toBeDefined();
    if (!first || !second) {
      return;
    }

    let state = createInitialPracticeState();
    expect(isFinished(state, 2)).toBe(false);
    expect(isFinished(state, 0)).toBe(true);

    state = practiceReducer(state, { type: 'flip', flipped: true });
    expect(state.flipped).toBe(true);
    expect(practiceReducer(state, { type: 'flip', flipped: true })).toBe(state);

    state = practiceReducer(state, { type: 'answer', phraseId: first.id, known: true });
    expect(state.index).toBe(1);
    expect(state.flipped).toBe(false);
    expect(isFinished(state, 2)).toBe(false);

    state = practiceReducer(state, { type: 'answer', phraseId: second.id, known: false });
    expect(state.index).toBe(2);
    expect(isFinished(state, 2)).toBe(true);

    const summary = buildSummary(phrases, state.answers);
    expect(summary).toEqual({
      total: 2,
      knownCount: 1,
      missed: [second],
      allKnown: false,
    });

    const restarted = practiceReducer(state, { type: 'restart' });
    expect(restarted).toEqual(createInitialPracticeState());
  });

  it('marks allKnown true when every phrase was answered known', () => {
    const phrases = makePhrases(2);
    const answers = Object.fromEntries(phrases.map((p) => [p.id, true]));

    expect(buildSummary(phrases, answers)).toEqual({
      total: 2,
      knownCount: 2,
      missed: [],
      allKnown: true,
    });
  });
});
