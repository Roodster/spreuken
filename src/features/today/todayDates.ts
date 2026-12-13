import { clampDateKeyToPresent, describeRelativeDay } from '@/domain/dailyNavigation';
import { nl } from '@/i18n/nl';

const FULL_DATE_FORMATTER = new Intl.DateTimeFormat('nl-NL', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const FULL_DATE_WITH_YEAR_FORMATTER = new Intl.DateTimeFormat('nl-NL', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const DAY_MONTH_FORMATTER = new Intl.DateTimeFormat('nl-NL', {
  day: 'numeric',
  month: 'long',
});

const DAY_MONTH_WITH_YEAR_FORMATTER = new Intl.DateTimeFormat('nl-NL', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat('nl-NL', {
  day: 'numeric',
  month: 'short',
});

const SHORT_DATE_WITH_YEAR_FORMATTER = new Intl.DateTimeFormat('nl-NL', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

interface ParsedDateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

function parseDateParts(dateKey: string): ParsedDateParts {
  const [yearStr, monthStr, dayStr] = dateKey.split('-');
  return {
    year: Number(yearStr),
    month: Number(monthStr),
    day: Number(dayStr),
  };
}

function toLocalDate(parts: ParsedDateParts): Date {
  return new Date(parts.year, parts.month - 1, parts.day);
}

function stripShortMonthDots(formatted: string): string {
  return formatted.replaceAll('.', '');
}

function capitaliseFirst(value: string): string {
  if (value.length === 0) {
    return value;
  }
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export interface TodayHeaderDisplay {
  readonly eyebrow: string;
  readonly title: string;
  readonly documentTitle: string;
  readonly navLabel: string;
  readonly announceLabel: string;
}

/**
 * Formats the Dutch eyebrow, heading, document title, compact navigator label,
 * and screen-reader announcement label for `viewedDateKey` relative to `todayKey`.
 */
export function formatTodayHeader(viewedDateKey: string, todayKey: string): TodayHeaderDisplay {
  const safeViewedKey = clampDateKeyToPresent(viewedDateKey, todayKey);
  const { kind, daysAgo } = describeRelativeDay(safeViewedKey, todayKey);

  const viewedParts = parseDateParts(safeViewedKey);
  const todayParts = parseDateParts(todayKey);
  const sameYear = viewedParts.year === todayParts.year;
  const viewedDate = toLocalDate(viewedParts);

  const fullDate = sameYear
    ? FULL_DATE_FORMATTER.format(viewedDate)
    : FULL_DATE_WITH_YEAR_FORMATTER.format(viewedDate);
  const shortDate = stripShortMonthDots(
    sameYear
      ? SHORT_DATE_FORMATTER.format(viewedDate)
      : SHORT_DATE_WITH_YEAR_FORMATTER.format(viewedDate),
  );

  switch (kind) {
    case 'today':
      return {
        eyebrow: fullDate,
        title: nl.today.title,
        documentTitle: nl.today.title,
        navLabel: `${nl.today.title} · ${shortDate}`,
        announceLabel: `${nl.today.title}, ${fullDate}`,
      };
    case 'yesterday':
      return {
        eyebrow: fullDate,
        title: nl.today.yesterday,
        documentTitle: nl.today.yesterday,
        navLabel: nl.today.yesterday,
        announceLabel: `${nl.today.yesterday}, ${fullDate}`,
      };
    case 'past': {
      const title = capitaliseFirst(
        sameYear
          ? DAY_MONTH_FORMATTER.format(viewedDate)
          : DAY_MONTH_WITH_YEAR_FORMATTER.format(viewedDate),
      );
      return {
        eyebrow: nl.today.daysAgo(daysAgo),
        title,
        documentTitle: title,
        navLabel: shortDate,
        announceLabel: fullDate,
      };
    }
    default: {
      const exhaustive: never = kind;
      throw new Error(`Unsupported relative day kind: ${String(exhaustive)}`);
    }
  }
}
