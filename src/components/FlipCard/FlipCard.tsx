import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { clsx } from 'clsx';
import { VisuallyHidden } from '@/components/ui/VisuallyHidden';

export type FlipCardSize = 'hero' | 'compact';

export interface FlipCardProps {
  readonly flipped: boolean;
  readonly onFlippedChange: (next: boolean) => void;
  readonly front: ReactNode;
  readonly back: ReactNode;
  readonly label: string;
  readonly announceFront: string;
  readonly announceBack: string;
  readonly size?: FlipCardSize;
  readonly className?: string;
}

const FLIP_DURATION_MS = 520;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function FlipCard({
  flipped,
  onFlippedChange,
  front,
  back,
  label,
  announceFront,
  announceBack,
  size = 'compact',
  className,
}: FlipCardProps): ReactElement {
  const [isFlipping, setIsFlipping] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const flipTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flipTimerRef.current !== null) {
        window.clearTimeout(flipTimerRef.current);
      }
    };
  }, []);

  const handleToggle = (): void => {
    const nextFlipped = !flipped;
    setAnnouncement(nextFlipped ? announceBack : announceFront);

    if (!prefersReducedMotion()) {
      setIsFlipping(true);
      if (flipTimerRef.current !== null) {
        window.clearTimeout(flipTimerRef.current);
      }
      flipTimerRef.current = window.setTimeout(() => {
        setIsFlipping(false);
        flipTimerRef.current = null;
      }, FLIP_DURATION_MS);
    }

    onFlippedChange(nextFlipped);
  };

  const aspectClass = size === 'hero' ? 'aspect-4/5' : 'aspect-5/4';

  return (
    <div className={clsx('flip-stage relative z-(--z-card) w-full max-w-(--card-max)', className)}>
      {/* Separate non-rotating shadow layer for subtle mid-flip elevation lift */}
      <div
        aria-hidden="true"
        data-flipping={isFlipping ? 'true' : 'false'}
        className="flip-shadow-layer rounded-card"
      />

      <div data-flipped={flipped ? 'true' : 'false'} className="flip-body relative">
        {/* Aspect-ratio sizer in the shared grid cell so WebKit grows the card when content is tall */}
        <div
          aria-hidden="true"
          className={clsx('pointer-events-none invisible col-start-1 row-start-1', aspectClass)}
        />

        <div
          inert={flipped}
          aria-hidden={flipped || undefined}
          className="flip-face flip-face-front rounded-card relative flex flex-col"
        >
          {front}
        </div>

        <div
          inert={!flipped}
          aria-hidden={!flipped || undefined}
          className="flip-face flip-face-back rounded-card relative flex flex-col"
        >
          {back}
        </div>
      </div>

      <button
        type="button"
        aria-label={label}
        aria-pressed={flipped}
        onClick={handleToggle}
        className="rounded-card absolute inset-0 z-10 cursor-pointer bg-transparent"
      />

      <VisuallyHidden role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </VisuallyHidden>
    </div>
  );
}
