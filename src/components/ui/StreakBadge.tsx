import type { ReactElement } from 'react';
import { clsx } from 'clsx';
import { Flame } from 'lucide-react';
import { VisuallyHidden } from '@/components/ui/VisuallyHidden';
import { nl } from '@/i18n/nl';

export interface StreakBadgeProps {
  readonly days: number;
  readonly animateNew?: boolean;
  readonly className?: string;
}

export function StreakBadge({
  days,
  animateNew = false,
  className,
}: StreakBadgeProps): ReactElement {
  if (days <= 0) {
    return (
      <div className={clsx('inline-flex items-center gap-1.5', className)}>
        <span className="t-ui-sm text-text-muted">{nl.streak.none}</span>
      </div>
    );
  }

  return (
    <div
      className={clsx(
        'rounded-pill border-border bg-surface shadow-elev-sm inline-flex items-center gap-1.5 border px-3 py-1.5',
        animateNew && 'animate-streak-pop',
        className,
      )}
    >
      <Flame size={16} strokeWidth={1.75} aria-hidden="true" className="text-warm shrink-0" />
      <span aria-hidden="true" className="t-ui-sm text-text font-semibold tabular-nums">
        {days}
      </span>
      <VisuallyHidden>{nl.streak.days(days)}</VisuallyHidden>
    </div>
  );
}
