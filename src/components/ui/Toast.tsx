import { useEffect, useState, type ReactElement } from 'react';
import { clsx } from 'clsx';
import { StatusMessage, type StatusTone } from './StatusMessage';

const MIN_AUTO_DISMISS_MS = 6000;

export interface ToastProps {
  readonly open: boolean;
  readonly message: string;
  readonly tone?: StatusTone;
  readonly durationMs?: number;
  readonly onDismiss: () => void;
  readonly className?: string;
}

export function Toast({
  open,
  message,
  tone = 'info',
  durationMs = MIN_AUTO_DISMISS_MS,
  onDismiss,
  className,
}: ToastProps): ReactElement | null {
  const [paused, setPaused] = useState(false);
  const safeDuration = Math.max(durationMs, MIN_AUTO_DISMISS_MS);

  useEffect(() => {
    if (!open || paused) {
      return undefined;
    }

    const timer = window.setTimeout(onDismiss, safeDuration);
    return () => {
      window.clearTimeout(timer);
    };
  }, [open, paused, safeDuration, onDismiss]);

  if (!open) {
    return null;
  }

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={clsx(
        'inset-x-f4 lg:bottom-f5 fixed bottom-[calc(var(--nav-h)+env(safe-area-inset-bottom)+var(--spacing-f3))] z-(--z-toast) mx-auto max-w-md',
        className,
      )}
    >
      <StatusMessage tone={tone} message={message} onDismiss={onDismiss} />
    </div>
  );
}
