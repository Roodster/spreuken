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
  info: 'text-lapis',
  success: 'text-verdigris',
  error: 'text-danger',
};

function renderToneIcon(tone: StatusTone): ReactElement {
  const iconClass = clsx('shrink-0', TONE_ICON_CLASSES[tone]);
  switch (tone) {
    case 'success':
      return <CheckCircle2 size={20} strokeWidth={1.5} aria-hidden="true" className={iconClass} />;
    case 'error':
      return <AlertCircle size={20} strokeWidth={1.5} aria-hidden="true" className={iconClass} />;
    case 'info':
      return <Info size={20} strokeWidth={1.5} aria-hidden="true" className={iconClass} />;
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
        'relief-md gap-f3 rounded-stone border-vein bg-marble-raised px-f4 py-f2 text-ink flex items-center justify-between border',
        className,
      )}
    >
      <div className="gap-f2 flex items-center">
        {renderToneIcon(tone)}
        <p className="t-ui">{message}</p>
      </div>
      {onDismiss ? (
        <IconButton label={nl.common.dismissNotification} variant="ghost" onClick={onDismiss}>
          <X size={20} strokeWidth={1.5} aria-hidden="true" />
        </IconButton>
      ) : null}
    </div>
  );
}
