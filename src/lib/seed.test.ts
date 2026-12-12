import { describe, expect, it } from 'vitest';
import { createPracticeSeed } from './seed';

describe('createPracticeSeed', () => {
  it('generates base-36 strings of at least 8 characters with distinct values', () => {
    const seeds = Array.from({ length: 20 }, () => createPracticeSeed());

    for (const seed of seeds) {
      expect(seed.length).toBeGreaterThanOrEqual(8);
      expect(seed).toMatch(/^[0-9a-z]+$/);
    }

    expect(new Set(seeds).size).toBe(20);
  });
});
