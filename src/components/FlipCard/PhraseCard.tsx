import type { ReactElement } from 'react';
import { clsx } from 'clsx';
import { Keystone } from '@/components/ui/Keystone';
import { Ornament } from '@/components/ui/Ornament';
import type { Phrase } from '@/domain/phrase';
import { usePointerKind } from '@/hooks/usePointerKind';
import { nl } from '@/i18n/nl';
import { FlipCard, type FlipCardShape } from './FlipCard';
import { getPhraseSizeClass, type PhraseSize } from './phraseSize';

export interface PhraseCardProps {
  readonly phrase: Phrase;
  readonly flipped: boolean;
  readonly onFlippedChange: (next: boolean) => void;
  readonly shape?: FlipCardShape;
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
  shape = 'block',
  showHint = true,
  animateEntry = false,
  className,
}: PhraseCardProps): ReactElement {
  const pointerKind = usePointerKind();
  const sizeClass = SIZE_CLASSES[getPhraseSizeClass(phrase.text)];
  const isArch = shape === 'arch';
  const radiusClass = isArch ? 'rounded-arch' : 'rounded-stone';
  const hintText = pointerKind === 'touch' ? nl.card.hintTouch : nl.card.hintPointer;

  const front = (
    <div
      className={clsx(
        'marble-card-front text-ink relative flex h-full w-full flex-col justify-between overflow-hidden text-center',
        radiusClass,
      )}
    >
      <div className={clsx('px-f4 flex justify-center', isArch ? 'pt-f5' : 'pt-f4')}>
        <Keystone type={phrase.type} />
      </div>

      <div
        className={clsx(
          'flex flex-1 items-center justify-center',
          isArch ? 'px-f5 py-f4' : 'px-f4 py-f4',
        )}
      >
        <p
          className={clsx(sizeClass, 'incised text-ink', animateEntry && 'animate-letters-settle')}
        >
          {phrase.text}
        </p>
      </div>

      <div className="gap-f3 flex flex-col items-center">
        {showHint ? (
          <p className="t-ui-sm px-f4 text-ink-muted">{hintText}</p>
        ) : (
          <span className="h-f2" aria-hidden="true" />
        )}
        <div className="hatch border-vein h-2 w-full border-t" aria-hidden="true" />
      </div>
    </div>
  );

  const back = (
    <div
      className={clsx(
        'paper-card-back relative flex h-full w-full flex-col justify-center overflow-hidden',
        isArch ? 'px-f5 pt-f6 pb-f5' : 'p-f5',
        radiusClass,
      )}
    >
      {/* Disegno drawing frame, corner crop marks, and sanguine study strokes */}
      <svg
        aria-hidden="true"
        viewBox="0 0 120 120"
        fill="none"
        className="top-f4 left-f4 text-sanguine pointer-events-none absolute size-12 opacity-45"
      >
        <path
          d="M8 24L24 8M10 34L34 10M18 38L38 18"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>

      <div
        className={clsx(
          'gap-f4 border-vein/70 relative flex flex-1 flex-col justify-center border',
          isArch ? 'rounded-b-stone px-f4 pt-f6 pb-f4 rounded-t-full' : 'rounded-stone p-f4',
        )}
      >
        <section className="gap-f2 flex flex-col text-left">
          <p className="t-inscription text-sanguine">{nl.card.meaning}</p>
          <p className="t-reading text-paper-ink">{phrase.meaning}</p>
        </section>

        <Ornament />

        <section className="gap-f2 flex flex-col text-left">
          <p className="t-inscription text-sanguine">{nl.card.example}</p>
          <p className="t-reading text-paper-ink-muted italic">{phrase.example}</p>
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
      shape={shape}
      className={clsx(animateEntry && 'animate-card-rise', className)}
    />
  );
}
