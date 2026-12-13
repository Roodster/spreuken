import type { ReactElement } from 'react';
import { clsx } from 'clsx';
import type { PhraseType } from '@/domain/phrase';
import { nl } from '@/i18n/nl';

export interface TypeBadgeProps {
  readonly type: PhraseType;
  readonly className?: string;
}

export function TypeBadge({ type, className }: TypeBadgeProps): ReactElement {
  return (
    <span
      className={clsx(
        't-eyebrow rounded-pill border-border bg-surface-sub text-text-muted inline-flex items-center border px-2.5 py-1',
        className,
      )}
    >
      {nl.phraseType[type].singular}
    </span>
  );
}
