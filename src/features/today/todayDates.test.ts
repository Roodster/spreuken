import { describe, expect, it } from 'vitest';
import { formatTodayHeader } from './todayDates';

describe('formatTodayHeader', () => {
  it('formats today with weekday, title, compact nav label, and announcement', () => {
    expect(formatTodayHeader('2026-12-13', '2026-12-13')).toEqual({
      eyebrow: 'zondag 13 december',
      title: 'Vandaag',
      documentTitle: 'Vandaag',
      navLabel: 'Vandaag · 13 dec',
      announceLabel: 'Vandaag, zondag 13 december',
    });
  });

  it('formats yesterday in the same year and across a year boundary', () => {
    expect(formatTodayHeader('2026-12-12', '2026-12-13')).toEqual({
      eyebrow: 'zaterdag 12 december',
      title: 'Gisteren',
      documentTitle: 'Gisteren',
      navLabel: 'Gisteren',
      announceLabel: 'Gisteren, zaterdag 12 december',
    });

    expect(formatTodayHeader('2025-12-31', '2026-01-01')).toEqual({
      eyebrow: 'woensdag 31 december 2025',
      title: 'Gisteren',
      documentTitle: 'Gisteren',
      navLabel: 'Gisteren',
      announceLabel: 'Gisteren, woensdag 31 december 2025',
    });
  });

  it('formats earlier past dates in the same year and previous years', () => {
    expect(formatTodayHeader('2026-12-10', '2026-12-13')).toEqual({
      eyebrow: '3 dagen geleden',
      title: '10 december',
      documentTitle: '10 december',
      navLabel: '10 dec',
      announceLabel: 'donderdag 10 december',
    });

    expect(formatTodayHeader('2025-12-10', '2026-12-13')).toEqual({
      eyebrow: '368 dagen geleden',
      title: '10 december 2025',
      documentTitle: '10 december 2025',
      navLabel: '10 dec 2025',
      announceLabel: 'woensdag 10 december 2025',
    });
  });
});
