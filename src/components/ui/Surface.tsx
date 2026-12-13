import type { ComponentPropsWithoutRef, ReactElement } from 'react';
import { clsx } from 'clsx';

export type SurfaceVariant = 'elevated' | 'subtle' | 'plain';

export interface SurfaceProps extends ComponentPropsWithoutRef<'div'> {
  readonly variant?: SurfaceVariant;
}

const VARIANT_CLASSES: Readonly<Record<SurfaceVariant, string>> = {
  elevated: 'bg-surface text-text border border-border shadow-elev-sm',
  subtle: 'bg-surface-sub text-text border border-border',
  plain: 'bg-surface text-text border border-border',
};

export function Surface({ variant = 'elevated', className, ...props }: SurfaceProps): ReactElement {
  return <div className={clsx('rounded-lg', VARIANT_CLASSES[variant], className)} {...props} />;
}
