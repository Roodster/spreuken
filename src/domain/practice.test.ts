import { describe, expect, it } from 'vitest';
import { makePhrases } from '@/test/factories';
import { parsePracticeSettings, selectPracticePhrases } from './practice';

describe('selectPracticePhrases', () => {
  it('returns an empty array when types is empty', () => {
    const phrases = makePhrases(10);

    const result = selectPracticePhrases(phrases, {
      types: [],
      count: 5,
      seed: 'seed-1',
    });

    expect(result).toEqual([]);
  });

  it('filters by type, caps by count, and never mutates input', () => {
    const phrases = makePhrases(30);
    const snapshot = [...phrases];

    const result = selectPracticePhrases(phrases, {
      types: ['proverb', 'idiom'],
      count: 5,
      seed: 'session-42',
    });

    expect(phrases).toEqual(snapshot);
    expect(result).toHaveLength(5);
    expect(new Set(result.map((p) => p.id)).size).toBe(5);
    for (const phrase of result) {
      expect(['proverb', 'idiom']).toContain(phrase.type);
    }
  });

  it('returns all matching phrases when count exceeds pool or count is all', () => {
    const phrases = makePhrases(6); // 2 of each type

    const capped = selectPracticePhrases(phrases, {
      types: ['saying'],
      count: 20,
      seed: 'seed-a',
    });
    const all = selectPracticePhrases(phrases, {
      types: ['proverb', 'saying', 'idiom'],
      count: 'all',
      seed: 'seed-a',
    });

    expect(capped).toHaveLength(2);
    expect(all).toHaveLength(6);
  });

  it('is deterministic for the same seed and differs across seeds', () => {
    const phrases = makePhrases(25);

    const run1 = selectPracticePhrases(phrases, {
      types: ['proverb', 'saying', 'idiom'],
      count: 10,
      seed: 'same-seed',
    });
    const run2 = selectPracticePhrases(phrases, {
      types: ['proverb', 'saying', 'idiom'],
      count: 10,
      seed: 'same-seed',
    });
    const runOther = selectPracticePhrases(phrases, {
      types: ['proverb', 'saying', 'idiom'],
      count: 10,
      seed: 'different-seed',
    });

    expect(run1).toEqual(run2);
    expect(run1).not.toEqual(runOther);
  });
});

describe('parsePracticeSettings', () => {
  it('parses valid numeric and "all" query strings and deduplicates types', () => {
    const numeric = parsePracticeSettings(
      new URLSearchParams('types=proverb,idiom,proverb&count=10&seed=abc123'),
    );
    const all = parsePracticeSettings(new URLSearchParams('types=saying&count=all&seed=xyz'));

    expect(numeric).toEqual({
      types: ['proverb', 'idiom'],
      count: 10,
      seed: 'abc123',
    });
    expect(all).toEqual({
      types: ['saying'],
      count: 'all',
      seed: 'xyz',
    });
  });

  it('returns null when any parameter is missing, unknown, or malformed', () => {
    expect(parsePracticeSettings(new URLSearchParams('count=5&seed=s'))).toBeNull();
    expect(parsePracticeSettings(new URLSearchParams('types=proverb&seed=s'))).toBeNull();
    expect(parsePracticeSettings(new URLSearchParams('types=proverb&count=5'))).toBeNull();
    expect(parsePracticeSettings(new URLSearchParams('types=proverb&count=5&seed=   '))).toBeNull();
    expect(parsePracticeSettings(new URLSearchParams('types=unknown&count=5&seed=s'))).toBeNull();
    expect(parsePracticeSettings(new URLSearchParams('types=proverb,&count=5&seed=s'))).toBeNull();
    expect(parsePracticeSettings(new URLSearchParams('types=proverb&count=7&seed=s'))).toBeNull();
    expect(parsePracticeSettings(new URLSearchParams('types=proverb&count=5.5&seed=s'))).toBeNull();
  });
});
