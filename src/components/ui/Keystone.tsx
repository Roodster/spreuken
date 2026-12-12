import type { ReactElement } from 'react';
import { clsx } from 'clsx';
import type { PhraseType } from '@/domain/phrase';
import { nl } from '@/i18n/nl';

export interface KeystoneProps {
  readonly type: PhraseType;
  readonly className?: string;
}

export function Keystone({ type, className }: KeystoneProps): ReactElement {
  const label = nl.phraseType[type].singular;

  return (
    <span
      className={clsx(
        't-inscription relief-sm rounded-chip bg-marble-raised px-f3 py-f1 text-ink-muted inline-flex items-center justify-center',
        className,
      )}
    >
      {label}
    </span>
  );
}
