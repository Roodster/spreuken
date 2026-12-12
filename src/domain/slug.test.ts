import { describe, expect, it } from 'vitest';
import { MAX_SLUG_LENGTH, PHRASE_ID_PATTERN, slugify } from './slug';

describe('slugify', () => {
  it('strips diacritics, removes apostrophes, and normalizes punctuation', () => {
    expect(slugify('Geïnspireerd één ideeënrijk café')).toBe('geinspireerd-een-ideeenrijk-cafe');
    expect(slugify("'s Ochtends vroeg, zo'n mooi weer!")).toBe('s-ochtends-vroeg-zon-mooi-weer');
    expect(slugify('Z’n hoed: op — en af?')).toBe('zn-hoed-op-en-af');
  });

  it('collapses and trims dashes and produces ids matching PHRASE_ID_PATTERN', () => {
    const slug = slugify('  --- Wie niet waagt,   die niet wint! ---  ');

    expect(slug).toBe('wie-niet-waagt-die-niet-wint');
    expect(PHRASE_ID_PATTERN.test(slug)).toBe(true);
  });

  it('caps length at 80 characters at a dash boundary', () => {
    const longText =
      'dit is een heel erg lange nederlandse uitdrukking die zeker langer is dan tachtig tekens in totaal';

    const slug = slugify(longText);

    expect(slug.length).toBeLessThanOrEqual(MAX_SLUG_LENGTH);
    expect(PHRASE_ID_PATTERN.test(slug)).toBe(true);
    expect(slug).toBe('dit-is-een-heel-erg-lange-nederlandse-uitdrukking-die-zeker-langer-is-dan');
  });

  it('falls back to hard cap when a single token exceeds 80 characters without dashes', () => {
    const singleWord = 'a'.repeat(100);

    const slug = slugify(singleWord);

    expect(slug).toHaveLength(MAX_SLUG_LENGTH);
    expect(PHRASE_ID_PATTERN.test(slug)).toBe(true);
  });

  it('is idempotent on already-slugified strings', () => {
    const first = slugify('De kat uit de boom kijken');
    const second = slugify(first);

    expect(second).toBe(first);
  });
});
