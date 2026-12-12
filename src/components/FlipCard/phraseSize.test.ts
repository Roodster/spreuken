import { describe, expect, it } from 'vitest';
import { getPhraseSizeClass } from './phraseSize';

describe('getPhraseSizeClass', () => {
  it('returns lg for empty strings and phrases up to 26 characters', () => {
    expect(getPhraseSizeClass('')).toBe('lg');
    expect(getPhraseSizeClass('   ')).toBe('lg');
    expect(getPhraseSizeClass('a'.repeat(26))).toBe('lg');
  });

  it('returns md for phrases between 27 and 52 characters', () => {
    expect(getPhraseSizeClass('a'.repeat(27))).toBe('md');
    expect(getPhraseSizeClass('a'.repeat(52))).toBe('md');
  });

  it('returns sm for phrases longer than 52 characters', () => {
    expect(getPhraseSizeClass('a'.repeat(53))).toBe('sm');
    expect(getPhraseSizeClass('a'.repeat(90))).toBe('sm');
  });
});
