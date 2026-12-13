import { useState, type ReactElement } from 'react';
import { clsx } from 'clsx';
import { Check, Heart } from 'lucide-react';
import { useIsFavorite, useIsKnown, useProgress } from '@/features/progress/useProgress';
import { nl } from '@/i18n/nl';

export interface PhraseActionsProps {
  readonly phraseId: string;
  readonly className?: string;
}

export function PhraseActions({ phraseId, className }: PhraseActionsProps): ReactElement {
  const known = useIsKnown(phraseId);
  const favorite = useIsFavorite(phraseId);
  const { setKnown, toggleFavorite } = useProgress();
  const [heartPulseKey, setHeartPulseKey] = useState(0);

  const handleToggleFavorite = (): void => {
    toggleFavorite(phraseId);
    setHeartPulseKey((k) => k + 1);
  };

  return (
    <div className={clsx('flex flex-col gap-3', className)}>
      <p className="t-ui-sm text-text-muted">{nl.today.knowQuestion}</p>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          aria-pressed={known}
          onClick={() => setKnown(phraseId, true)}
          className={clsx(
            't-ui press inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-md border px-4 py-2.5 font-medium',
            known
              ? 'border-accent bg-accent-soft text-accent'
              : 'border-border bg-surface text-text hover:border-border-strong hover:bg-surface-sub',
          )}
        >
          {known ? <Check size={18} strokeWidth={1.75} aria-hidden="true" /> : null}
          <span>{nl.today.known}</span>
        </button>

        <button
          type="button"
          aria-pressed={!known}
          onClick={() => setKnown(phraseId, false)}
          className={clsx(
            't-ui press inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-md border px-4 py-2.5 font-medium',
            !known
              ? 'border-accent bg-accent-soft text-accent'
              : 'border-border bg-surface text-text hover:border-border-strong hover:bg-surface-sub',
          )}
        >
          {!known ? <Check size={18} strokeWidth={1.75} aria-hidden="true" /> : null}
          <span>{nl.today.learning}</span>
        </button>

        <button
          type="button"
          aria-label={nl.today.favorite}
          aria-pressed={favorite}
          onClick={handleToggleFavorite}
          className={clsx(
            'press inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md border',
            favorite
              ? 'border-warm/50 bg-surface-sub text-warm'
              : 'border-border bg-surface text-text hover:border-border-strong hover:bg-surface-sub',
          )}
        >
          <Heart
            key={heartPulseKey}
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
            className={clsx(
              favorite ? 'fill-warm text-warm' : 'text-text-muted',
              heartPulseKey > 0 && 'animate-fav-pulse',
            )}
          />
        </button>
      </div>
    </div>
  );
}
