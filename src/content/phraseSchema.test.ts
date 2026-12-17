import { describe, expect, it } from 'vitest';
import { makePhrase } from '@/test/factories';
import { phrasesFileSchema } from './phraseSchema';

describe('phrasesFileSchema', () => {
  it('accepts a valid phrases file', () => {
    const data = {
      schemaVersion: 1,
      phrases: [makePhrase({ id: 'eerste-spreuk', text: 'Eerste spreuk' })],
    };

    const result = phrasesFileSchema.safeParse(data);

    expect(result.success).toBe(true);
  });

  it('rejects an unsupported schemaVersion', () => {
    const result = phrasesFileSchema.safeParse({
      schemaVersion: 2,
      phrases: [makePhrase()],
    });

    expect(result.success).toBe(false);
  });

  it('rejects invalid id format and id exceeding 80 characters', () => {
    const badFormat = phrasesFileSchema.safeParse({
      schemaVersion: 1,
      phrases: [makePhrase({ id: 'Bad_Id!' })],
    });
    const tooLong = phrasesFileSchema.safeParse({
      schemaVersion: 1,
      phrases: [makePhrase({ id: 'a'.repeat(81) })],
    });

    expect(badFormat.success).toBe(false);
    expect(tooLong.success).toBe(false);
  });

  it('rejects text shorter than 3 or longer than 120 characters after trimming', () => {
    const tooShort = phrasesFileSchema.safeParse({
      schemaVersion: 1,
      phrases: [makePhrase({ text: '  ab  ' })],
    });
    const tooLong = phrasesFileSchema.safeParse({
      schemaVersion: 1,
      phrases: [makePhrase({ text: 'x'.repeat(121) })],
    });

    expect(tooShort.success).toBe(false);
    expect(tooLong.success).toBe(false);
  });

  it('accepts concise 1-word meanings of at least 5 characters', () => {
    const result = phrasesFileSchema.safeParse({
      schemaVersion: 1,
      phrases: [
        makePhrase({
          id: 'nooit-spreuk',
          text: 'Wanneer Pasen en Pinksteren op één dag vallen.',
          meaning: 'Nooit.',
        }),
      ],
    });

    expect(result.success).toBe(true);
  });

  it('rejects invalid type, missing/invalid region, meaning bounds, and example bounds', () => {
    const badType = phrasesFileSchema.safeParse({
      schemaVersion: 1,
      phrases: [{ ...makePhrase(), type: 'quote' }],
    });
    const badRegion = phrasesFileSchema.safeParse({
      schemaVersion: 1,
      phrases: [{ ...makePhrase(), region: 'fr' }],
    });
    const { region: _omitted, ...withoutRegion } = makePhrase();
    void _omitted;
    const missingRegion = phrasesFileSchema.safeParse({
      schemaVersion: 1,
      phrases: [withoutRegion],
    });
    const shortMeaning = phrasesFileSchema.safeParse({
      schemaVersion: 1,
      phrases: [makePhrase({ meaning: 'Kort' })],
    });
    const longMeaning = phrasesFileSchema.safeParse({
      schemaVersion: 1,
      phrases: [makePhrase({ meaning: 'm'.repeat(301) })],
    });
    const shortExample = phrasesFileSchema.safeParse({
      schemaVersion: 1,
      phrases: [makePhrase({ example: 'Te kort.' })],
    });
    const longExample = phrasesFileSchema.safeParse({
      schemaVersion: 1,
      phrases: [makePhrase({ example: 'e'.repeat(301) })],
    });

    expect(badType.success).toBe(false);
    expect(badRegion.success).toBe(false);
    expect(missingRegion.success).toBe(false);
    expect(shortMeaning.success).toBe(false);
    expect(longMeaning.success).toBe(false);
    expect(shortExample.success).toBe(false);
    expect(longExample.success).toBe(false);
  });

  it('rejects duplicate ids', () => {
    const result = phrasesFileSchema.safeParse({
      schemaVersion: 1,
      phrases: [
        makePhrase({ id: 'same-id', text: 'Eerste unieke tekst' }),
        makePhrase({ id: 'same-id', text: 'Tweede unieke tekst' }),
      ],
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toContain('Duplicate phrase id');
    }
  });

  it('rejects duplicate normalized text (case and diacritic insensitive)', () => {
    const result = phrasesFileSchema.safeParse({
      schemaVersion: 1,
      phrases: [
        makePhrase({ id: 'een-cafe', text: 'Één café' }),
        makePhrase({ id: 'tweede-cafe', text: 'een   cafe' }),
      ],
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toContain('Duplicate normalized phrase text');
    }
  });
});
