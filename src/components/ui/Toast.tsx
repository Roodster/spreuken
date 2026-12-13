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
        'fixed inset-x-4 bottom-[calc(var(--nav-h)+env(safe-area-inset-bottom)+1rem)] z-(--z-toast) mx-auto max-w-md lg:bottom-6',
        className,
      )}
    >
      <StatusMessage tone={tone} message={message} onDismiss={onDismiss} />
    </div>
  );
}
