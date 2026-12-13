import type { ReactElement } from 'react';
import { clsx } from 'clsx';
import { Button } from './Button';

export interface EmptyStateProps {
  readonly title: string;
  readonly description?: string;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
  readonly className?: string;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps): ReactElement {
  return (
    <div
      className={clsx(
        'rounded-card border-border-strong/50 bg-surface flex flex-col items-center gap-3 border border-dashed px-6 py-10 text-center',
        className,
      )}
    >
      <h2 className="t-heading text-text">{title}</h2>
      {description ? <p className="t-ui text-text-muted max-w-md">{description}</p> : null}
      {actionLabel && onAction ? (
        <Button variant="primary" onClick={onAction} className="mt-2">
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
