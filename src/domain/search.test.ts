import { describe, expect, it } from 'vitest';
import { makePhrase } from '@/test/factories';
import { filterPhrases, normalizeForSearch } from './search';

describe('search domain utilities', () => {
  describe('normalizeForSearch', () => {
    it('strips diacritics, lowercases, and collapses whitespace', () => {
      expect(normalizeForSearch('  Één   geïnspireerd\tCAFÉ  ')).toBe('een geinspireerd cafe');
    });
  });

  describe('filterPhrases', () => {
    const phrases = [
      makePhrase({
        id: 'zeta',
        text: 'Zonder blikken of blozen',
        type: 'idiom',
        meaning: 'Zonder enige schaamte iets beweren.',
      }),
      makePhrase({
        id: 'alpha',
        text: 'Álle begin is moeilijk',
        type: 'proverb',
        meaning: 'Starten kost altijd moeite en geduld.',
      }),
      makePhrase({
        id: 'cafe',
        text: 'Café-praat aan de toog',
        type: 'saying',
        region: 'be',
        meaning: 'Geïmproviseerde opmerkingen zonder bewijs.',
      }),
    ];

    it('returns all phrases sorted by normalized Dutch text when query and types are empty', () => {
      const result = filterPhrases(phrases, { query: '', types: [] });

      expect(result.map((p) => p.id)).toEqual(['alpha', 'cafe', 'zeta']);
    });

    it('matches diacritic-insensitively and across multiple tokens in text and meaning', () => {
      const diacriticMatch = filterPhrases(phrases, {
        query: 'cafe geimproviseerde',
        types: [],
      });
      const crossFieldMatch = filterPhrases(phrases, {
        query: 'begin geduld',
        types: [],
      });

      expect(diacriticMatch.map((p) => p.id)).toEqual(['cafe']);
      expect(crossFieldMatch.map((p) => p.id)).toEqual(['alpha']);
    });

    it('filters by phrase types combined with query', () => {
      const result = filterPhrases(phrases, {
        query: 'zonder',
        types: ['idiom'],
      });

      expect(result.map((p) => p.id)).toEqual(['zeta']);
    });

    it('returns empty array when not all query tokens match', () => {
      const result = filterPhrases(phrases, {
        query: 'begin schaamte',
        types: [],
      });

      expect(result).toEqual([]);
    });

    it('filters by regions when a subset is given and includes all when omitted, empty, or full', () => {
      expect(
        filterPhrases(phrases, { query: '', types: [], regions: [] }).map((p) => p.id),
      ).toEqual(['alpha', 'cafe', 'zeta']);
      expect(
        filterPhrases(phrases, { query: '', types: [], regions: ['nl', 'be'] }).map((p) => p.id),
      ).toEqual(['alpha', 'cafe', 'zeta']);
      expect(
        filterPhrases(phrases, { query: '', types: [], regions: ['be'] }).map((p) => p.id),
      ).toEqual(['cafe']);
      expect(
        filterPhrases(phrases, { query: '', types: [], regions: ['nl'] }).map((p) => p.id),
      ).toEqual(['alpha', 'zeta']);
      expect(
        filterPhrases(phrases, { query: 'zonder', types: ['saying'], regions: ['be'] }).map(
          (p) => p.id,
        ),
      ).toEqual(['cafe']);
    });
  });
});
