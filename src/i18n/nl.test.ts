import { describe, expect, it } from 'vitest';
import { nl } from './nl';

describe('nl string formatting helpers', () => {
  it('handles singular, plural, and zero counts cleanly', () => {
    expect(nl.streak.days(1)).toBe('1 dag op rij');
    expect(nl.streak.days(2)).toBe('2 dagen op rij');
    expect(nl.today.streakExtended(3)).toBe('Mooi: dag 3 op rij.');
    expect(nl.today.daysAgo(3)).toBe('3 dagen geleden');
    expect(nl.today.announceDate('Gisteren, zaterdag 12 december')).toBe(
      'Spreuk van Gisteren, zaterdag 12 december',
    );

    expect(nl.browse.total(0)).toBe('0 spreuken');
    expect(nl.browse.total(1)).toBe('1 spreuk');
    expect(nl.browse.total(2)).toBe('2 spreuken');

    expect(nl.browse.results(0)).toBe('Geen resultaten');
    expect(nl.browse.results(1)).toBe('1 resultaat');
    expect(nl.browse.results(2)).toBe('2 resultaten');

    expect(nl.practice.summary(1, 1)).toBe('1 kaart uit 1 soort');
    expect(nl.practice.summary(5, 2)).toBe('5 kaarten uit 2 soorten');
    expect(nl.practice.summaryAll(4)).toBe('Alle 4 beschikbare spreuken');
    expect(nl.practice.available(12)).toBe('12 beschikbaar');
    expect(nl.practice.progress(2, 5)).toBe('2 van 5');
    expect(nl.practice.doneScore(4, 5)).toBe('Je kende 4 van de 5.');

    expect(nl.settings.knownOf(3, 12)).toBe('Gekend: 3 van 12');
    expect(nl.settings.favorites(2)).toBe('Favorieten: 2');
    expect(nl.settings.longestStreak(0)).toBe('Langste reeks: 0 dagen');
    expect(nl.settings.longestStreak(1)).toBe('Langste reeks: 1 dag');
    expect(nl.settings.longestStreak(2)).toBe('Langste reeks: 2 dagen');
    expect(nl.settings.version('1.0.0')).toBe('Versie 1.0.0');
    expect(nl.auth.signedInAs('Jan')).toBe('Ingelogd als Jan');
  });
});
