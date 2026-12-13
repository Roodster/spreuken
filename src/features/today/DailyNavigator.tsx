import type { ReactElement } from 'react';
import { clsx } from 'clsx';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { IconButton } from '@/components/ui/IconButton';
import { nl } from '@/i18n/nl';

export interface DailyNavigatorProps {
  readonly isToday: boolean;
  readonly canGoNext: boolean;
  readonly centerLabel: string;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
  readonly onReturnToToday: () => void;
  readonly label?: string;
  readonly className?: string;
}

export function DailyNavigator({
  isToday,
  canGoNext,
  centerLabel,
  onPrevious,
  onNext,
  onReturnToToday,
  label = nl.today.historyNav,
  className,
}: DailyNavigatorProps): ReactElement {
  return (
    <nav
      aria-label={label}
      className={clsx(
        'daily-navigator border-border bg-surface shadow-elev-sm flex w-full max-w-(--card-max) items-center justify-between gap-2 rounded-lg border p-1.5',
        className,
      )}
    >
      <IconButton variant="ghost" label={nl.today.previousDay} onClick={onPrevious}>
        <ChevronLeft size={20} strokeWidth={1.75} aria-hidden="true" />
      </IconButton>

      {isToday ? (
        <span className="t-ui-sm text-text-muted min-w-0 truncate px-2 text-center tabular-nums select-none">
          {centerLabel}
        </span>
      ) : (
        <button
          type="button"
          onClick={onReturnToToday}
          className="t-ui-sm bg-accent-soft text-accent hover:bg-accent-soft/80 press min-h-11 min-w-0 cursor-pointer truncate rounded-md px-3 font-medium whitespace-nowrap"
        >
          {nl.today.backToToday}
        </button>
      )}

      <IconButton variant="ghost" label={nl.today.nextDay} disabled={!canGoNext} onClick={onNext}>
        <ChevronRight size={20} strokeWidth={1.75} aria-hidden="true" />
      </IconButton>
    </nav>
  );
}
