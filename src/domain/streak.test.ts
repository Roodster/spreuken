import { describe, expect, it } from 'vitest';
import { applyDailyCompletion, getDisplayStreak, type Streak } from './streak';

describe('streak domain utilities', () => {
  it('starts a streak at 1 on first-ever completion', () => {
    const initial: Streak = { current: 0, longest: 0, lastDay: null };

    const next = applyDailyCompletion(initial, '2026-05-10');

    expect(next).toEqual({ current: 1, longest: 1, lastDay: '2026-05-10' });
  });

  it('increments streak on consecutive days and updates longest', () => {
    const day1 = applyDailyCompletion({ current: 0, longest: 0, lastDay: null }, '2026-05-10');
    const day2 = applyDailyCompletion(day1, '2026-05-11');
    const day3 = applyDailyCompletion(day2, '2026-05-12');

    expect(day3).toEqual({ current: 3, longest: 3, lastDay: '2026-05-12' });
  });

  it('returns the exact same reference when completed twice on the same day', () => {
    const streak: Streak = { current: 2, longest: 4, lastDay: '2026-05-10' };

    const same = applyDailyCompletion(streak, '2026-05-10');

    expect(same).toBe(streak);
  });

  it('resets current to 1 after a gap while preserving longest', () => {
    const streak: Streak = { current: 5, longest: 5, lastDay: '2026-05-10' };

    const afterGap = applyDailyCompletion(streak, '2026-05-12');

    expect(afterGap).toEqual({ current: 1, longest: 5, lastDay: '2026-05-12' });
  });

  describe('getDisplayStreak', () => {
    it('shows current streak if lastDay is today or yesterday, and 0 otherwise', () => {
      const streak: Streak = { current: 4, longest: 6, lastDay: '2026-05-10' };

      expect(getDisplayStreak(streak, '2026-05-10')).toBe(4);
      expect(getDisplayStreak(streak, '2026-05-11')).toBe(4);
      expect(getDisplayStreak(streak, '2026-05-12')).toBe(0);
      expect(getDisplayStreak({ current: 0, longest: 0, lastDay: null }, '2026-05-10')).toBe(0);
    });
  });
});
