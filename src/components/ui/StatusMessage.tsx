import type { ReactElement } from 'react';
import { clsx } from 'clsx';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { nl } from '@/i18n/nl';
import { IconButton } from './IconButton';

export type StatusTone = 'info' | 'success' | 'error';

export interface StatusMessageProps {
  readonly tone?: StatusTone;
  readonly message: string;
  readonly onDismiss?: () => void;
  readonly className?: string;
}

const TONE_ICON_CLASSES: Readonly<Record<StatusTone, string>> = {
  info: 'text-accent',
  success: 'text-success',
  error: 'text-danger',
};

function renderToneIcon(tone: StatusTone): ReactElement {
  const iconClass = clsx('shrink-0', TONE_ICON_CLASSES[tone]);
  switch (tone) {
    case 'success':
      return <CheckCircle2 size={18} strokeWidth={1.75} aria-hidden="true" className={iconClass} />;
    case 'error':
      return <AlertCircle size={18} strokeWidth={1.75} aria-hidden="true" className={iconClass} />;
    case 'info':
      return <Info size={18} strokeWidth={1.75} aria-hidden="true" className={iconClass} />;
  }
}

export function StatusMessage({
  tone = 'info',
  message,
  onDismiss,
  className,
}: StatusMessageProps): ReactElement {
  const isError = tone === 'error';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? undefined : 'polite'}
      className={clsx(
        'border-border bg-surface text-text shadow-elev-md flex items-center justify-between gap-3 rounded-lg border px-4 py-3',
        className,
      )}
    >
      <div className="flex items-center gap-2.5">
        {renderToneIcon(tone)}
        <p className="t-ui">{message}</p>
      </div>
      {onDismiss ? (
        <IconButton label={nl.common.dismissNotification} variant="ghost" onClick={onDismiss}>
          <X size={18} strokeWidth={1.75} aria-hidden="true" />
        </IconButton>
      ) : null}
    </div>
  );
}
