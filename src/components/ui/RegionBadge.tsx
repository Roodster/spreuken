import type { ReactElement } from 'react';
import { clsx } from 'clsx';
import type { PhraseRegion } from '@/domain/phrase';
import { nl } from '@/i18n/nl';

export interface RegionBadgeProps {
  readonly region: PhraseRegion;
  readonly className?: string;
}

export function RegionBadge({ region, className }: RegionBadgeProps): ReactElement {
  return (
    <span
      className={clsx(
        't-eyebrow rounded-pill border-border bg-surface text-text-muted inline-flex items-center border px-2.5 py-1',
        className,
      )}
    >
      {nl.phraseRegion[region].label}
    </span>
  );
}
