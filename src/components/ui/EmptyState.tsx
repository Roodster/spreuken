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
    <div className={clsx('hatch rounded-stone border-vein p-f1 border', className)}>
      <div className="gap-f3 rounded-stone bg-marble-raised p-f5 flex flex-col items-center text-center">
        <h2 className="t-heading text-ink">{title}</h2>
        {description ? <p className="t-ui text-ink-muted max-w-md">{description}</p> : null}
        {actionLabel && onAction ? (
          <Button variant="primary" onClick={onAction} className="mt-f2">
            {actionLabel}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
