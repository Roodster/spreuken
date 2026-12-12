import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { clsx } from 'clsx';
import { VisuallyHidden } from '@/components/ui/VisuallyHidden';

export type FlipCardShape = 'arch' | 'block';

export interface FlipCardProps {
  readonly flipped: boolean;
  readonly onFlippedChange: (next: boolean) => void;
  readonly front: ReactNode;
  readonly back: ReactNode;
  readonly label: string;
  readonly announceFront: string;
  readonly announceBack: string;
  readonly shape?: FlipCardShape;
  readonly className?: string;
}

const FLIP_DURATION_MS = 760;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function supportsPointerLight(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches && !prefersReducedMotion();
}

export function FlipCard({
  flipped,
  onFlippedChange,
  front,
  back,
  label,
  announceFront,
  announceBack,
  shape = 'block',
  className,
}: FlipCardProps): ReactElement {
  const [isFlipping, setIsFlipping] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const stageRef = useRef<HTMLDivElement | null>(null);
  const flipTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flipTimerRef.current !== null) {
        window.clearTimeout(flipTimerRef.current);
      }
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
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

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (!supportsPointerLight() || rafRef.current !== null) {
      return;
    }

    const clientX = event.clientX;
    const clientY = event.clientY;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const stage = stageRef.current;
      if (!stage) {
        return;
      }
      const rect = stage.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        return;
      }
      const xPercent = ((clientX - rect.left) / rect.width) * 100;
      const yPercent = ((clientY - rect.top) / rect.height) * 100;
      stage.style.setProperty('--pointer-x', `${xPercent.toFixed(1)}%`);
      stage.style.setProperty('--pointer-y', `${yPercent.toFixed(1)}%`);
    });
  };

  const shapeRadiusClass = shape === 'arch' ? 'rounded-arch' : 'rounded-stone';
  const aspectClass = shape === 'arch' ? 'aspect-5/8' : 'aspect-4/5';

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      className={clsx('flip-stage relative z-(--z-card) w-full max-w-md', className)}
    >
      {/* Separate non-rotating cast shadow layer so the top-left light stays fixed */}
      <div
        aria-hidden="true"
        data-flipping={isFlipping ? 'true' : 'false'}
        className={clsx('flip-shadow-layer', shapeRadiusClass)}
      />

      <div
        data-flipped={flipped ? 'true' : 'false'}
        className={clsx('flip-body relative', aspectClass)}
      >
        <div
          inert={flipped}
          aria-hidden={flipped || undefined}
          className={clsx('flip-face flip-face-front relative flex flex-col', shapeRadiusClass)}
        >
          {front}
          <div
            aria-hidden="true"
            className={clsx('pointer-light-layer overflow-hidden', shapeRadiusClass)}
          />
          <div
            aria-hidden="true"
            data-active={isFlipping ? 'true' : 'false'}
            className={clsx('flip-sheen overflow-hidden', shapeRadiusClass)}
          />
        </div>

        <div
          inert={!flipped}
          aria-hidden={!flipped || undefined}
          className={clsx('flip-face flip-face-back relative flex flex-col', shapeRadiusClass)}
        >
          {back}
        </div>
      </div>

      <button
        type="button"
        aria-label={label}
        aria-pressed={flipped}
        onClick={handleToggle}
        className={clsx('absolute inset-0 z-10 cursor-pointer bg-transparent', shapeRadiusClass)}
      />

      <VisuallyHidden role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </VisuallyHidden>
    </div>
  );
}
