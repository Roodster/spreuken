import { describe, expect, it } from 'vitest';
import { createRng, hashStringToSeed, shuffle } from './random';

describe('random domain utilities', () => {
  describe('hashStringToSeed', () => {
    it('returns deterministic unsigned 32-bit seeds', () => {
      const seedA = hashStringToSeed('spreuken-daily-v1');
      const seedB = hashStringToSeed('spreuken-daily-v1');
      const seedOther = hashStringToSeed('spreuken-daily-v2');

      expect(seedA).toBe(seedB);
      expect(seedA).not.toBe(seedOther);
      expect(Number.isInteger(seedA)).toBe(true);
      expect(seedA).toBeGreaterThanOrEqual(0);
      expect(seedA).toBeLessThan(2 ** 32);
    });
  });

  describe('createRng', () => {
    it('produces identical sequences in [0, 1) for the same seed', () => {
      const rng1 = createRng(12345);
      const rng2 = createRng(12345);

      const seq1 = Array.from({ length: 20 }, () => rng1());
      const seq2 = Array.from({ length: 20 }, () => rng2());

      expect(seq1).toEqual(seq2);
      for (const value of seq1) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThan(1);
      }
    });

    it('produces different sequences for different seeds', () => {
      const rng1 = createRng(1);
      const rng2 = createRng(2);

      const seq1 = Array.from({ length: 10 }, () => rng1());
      const seq2 = Array.from({ length: 10 }, () => rng2());

      expect(seq1).not.toEqual(seq2);
    });
  });

  describe('shuffle', () => {
    it('returns a deterministic permutation without mutating the input array', () => {
      const input = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
      const snapshot = [...input];

      const shuffled1 = shuffle(input, createRng(hashStringToSeed('seed-x')));
      const shuffled2 = shuffle(input, createRng(hashStringToSeed('seed-x')));

      expect(input).toEqual(snapshot);
      expect(shuffled1).toEqual(shuffled2);
      expect(shuffled1).not.toBe(input);
      expect([...shuffled1].sort()).toEqual([...input].sort());
      expect(shuffled1).not.toEqual(snapshot);
    });

    it('handles empty and single-element arrays', () => {
      expect(shuffle([], createRng(1))).toEqual([]);
      expect(shuffle(['only'], createRng(1))).toEqual(['only']);
    });
  });
});
