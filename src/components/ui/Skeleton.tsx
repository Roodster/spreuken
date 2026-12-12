import type { ReactElement } from 'react';
import { clsx } from 'clsx';

export interface SkeletonProps {
  readonly className?: string;
}

export function Skeleton({ className }: SkeletonProps): ReactElement {
  return (
    <div
      aria-hidden="true"
      className={clsx('rounded-stone bg-marble-sunken relative overflow-hidden', className)}
    >
      <div className="animate-skeleton-sheen via-marble-raised/60 absolute inset-0 bg-gradient-to-r from-transparent to-transparent" />
    </div>
  );
}
