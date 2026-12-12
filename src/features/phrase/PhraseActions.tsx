import { useState, type ReactElement } from 'react';
import { clsx } from 'clsx';
import { Check, Heart } from 'lucide-react';
import { IconButton } from '@/components/ui/IconButton';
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
    <div className={clsx('gap-f3 flex flex-col', className)}>
      <p className="t-ui-sm text-ink-muted">{nl.today.knowQuestion}</p>

      <div className="gap-f2 flex flex-wrap items-center">
        <button
          type="button"
          aria-pressed={known}
          onClick={() => setKnown(phraseId, true)}
          className={clsx(
            't-ui press gap-f2 rounded-stone px-f3 py-f2 inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center font-medium',
            known
              ? 'recess border-lapis bg-marble-sunken text-lapis font-semibold'
              : 'relief-sm border-edge bg-marble-raised text-ink hover:bg-marble',
          )}
        >
          {known ? <Check size={18} strokeWidth={1.5} aria-hidden="true" /> : null}
          <span>{nl.today.known}</span>
        </button>

        <button
          type="button"
          aria-pressed={!known}
          onClick={() => setKnown(phraseId, false)}
          className={clsx(
            't-ui press gap-f2 rounded-stone px-f3 py-f2 inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center font-medium',
            !known
              ? 'recess border-lapis bg-marble-sunken text-lapis font-semibold'
              : 'relief-sm border-edge bg-marble-raised text-ink hover:bg-marble',
          )}
        >
          {!known ? <Check size={18} strokeWidth={1.5} aria-hidden="true" /> : null}
          <span>{nl.today.learning}</span>
        </button>

        <IconButton
          label={nl.today.favorite}
          variant="secondary"
          aria-pressed={favorite}
          onClick={handleToggleFavorite}
        >
          <Heart
            key={heartPulseKey}
            size={20}
            strokeWidth={1.5}
            aria-hidden="true"
            className={clsx(
              favorite ? 'fill-sanguine text-sanguine' : 'text-ink-muted',
              heartPulseKey > 0 && 'animate-fav-pulse',
            )}
          />
        </IconButton>
      </div>
    </div>
  );
}
