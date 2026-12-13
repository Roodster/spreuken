import type { ReactElement } from 'react';
import { clsx } from 'clsx';

export interface SkeletonProps {
  readonly className?: string;
}

export function Skeleton({ className }: SkeletonProps): ReactElement {
  return (
    <div
      aria-hidden="true"
      className={clsx('animate-skeleton-pulse bg-surface-sub rounded-md', className)}
    />
  );
}
