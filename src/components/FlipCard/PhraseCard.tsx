import type { ReactElement } from 'react';
import { clsx } from 'clsx';
import { RotateCw } from 'lucide-react';
import { Divider } from '@/components/ui/Divider';
import { RegionBadge } from '@/components/ui/RegionBadge';
import { TypeBadge } from '@/components/ui/TypeBadge';
import type { Phrase } from '@/domain/phrase';
import { usePointerKind } from '@/hooks/usePointerKind';
import { nl } from '@/i18n/nl';
import { FlipCard, type FlipCardSize } from './FlipCard';
import { getPhraseSizeClass, type PhraseSize } from './phraseSize';

export interface PhraseCardProps {
  readonly phrase: Phrase;
  readonly flipped: boolean;
  readonly onFlippedChange: (next: boolean) => void;
  readonly size?: FlipCardSize;
  readonly showHint?: boolean;
  readonly animateEntry?: boolean;
  readonly className?: string;
}

const SIZE_CLASSES: Readonly<Record<PhraseSize, string>> = {
  lg: 't-display-lg',
  md: 't-display-md',
  sm: 't-display-sm',
};

export function PhraseCard({
  phrase,
  flipped,
  onFlippedChange,
  size = 'compact',
  showHint = true,
  animateEntry = false,
  className,
}: PhraseCardProps): ReactElement {
  const pointerKind = usePointerKind();
  const sizeClass = SIZE_CLASSES[getPhraseSizeClass(phrase.text)];
  const hintText = pointerKind === 'touch' ? nl.card.hintTouch : nl.card.hintPointer;

  const front = (
    <div className="rounded-card border-border bg-surface text-text flex h-full w-full flex-col justify-between border p-6 sm:p-8">
      <div className="flex flex-wrap items-center gap-1.5">
        <TypeBadge type={phrase.type} />
        <RegionBadge region={phrase.region} />
      </div>

      <div className="flex flex-1 items-center justify-center py-6 text-center">
        <p className={clsx(sizeClass, 'text-text')}>{phrase.text}</p>
      </div>

      <div className="flex min-h-5 items-center justify-center">
        {showHint ? (
          <p className="t-ui-sm text-text-muted inline-flex items-center gap-1.5">
            <RotateCw size={14} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
            <span>{hintText}</span>
          </p>
        ) : null}
      </div>
    </div>
  );

  const back = (
    <div className="rounded-card border-border bg-card-back flex h-full w-full flex-col justify-between gap-5 border p-6 text-left sm:p-8">
      <div className="flex items-center justify-between gap-3">
        <div className="flex shrink-0 items-center gap-1.5">
          <TypeBadge type={phrase.type} />
          <RegionBadge region={phrase.region} />
        </div>
        <p className="t-ui-sm text-card-back-muted truncate">{phrase.text}</p>
      </div>

      <div className="flex flex-1 flex-col justify-center gap-5">
        <section className="flex flex-col gap-2">
          <p className="t-eyebrow text-accent">{nl.card.meaning}</p>
          <p className="t-reading text-card-back-text">{phrase.meaning}</p>
        </section>

        <Divider />

        <section className="flex flex-col gap-2">
          <p className="t-eyebrow text-card-back-muted">{nl.card.example}</p>
          <p className="t-reading text-card-back-muted italic">{phrase.example}</p>
        </section>
      </div>
    </div>
  );

  return (
    <FlipCard
      flipped={flipped}
      onFlippedChange={onFlippedChange}
      front={front}
      back={back}
      label={nl.card.flipLabel}
      announceFront={`${nl.card.announceFront}: ${phrase.text}`}
      announceBack={`${nl.card.announceBack}: ${phrase.meaning}`}
      size={size}
      className={clsx(animateEntry && 'animate-card-enter', className)}
    />
  );
}
