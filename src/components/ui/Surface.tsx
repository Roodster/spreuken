import type { ComponentPropsWithoutRef, ReactElement } from 'react';
import { clsx } from 'clsx';

export type SurfaceVariant = 'raised' | 'sunken' | 'paper';

export interface SurfaceProps extends ComponentPropsWithoutRef<'div'> {
  readonly variant?: SurfaceVariant;
}

const VARIANT_CLASSES: Readonly<Record<SurfaceVariant, string>> = {
  raised: 'bg-marble-raised text-ink relief-md',
  sunken: 'bg-marble-sunken text-ink recess',
  paper: 'bg-paper text-paper-ink relief-md',
};

export function Surface({ variant = 'raised', className, ...props }: SurfaceProps): ReactElement {
  return <div className={clsx('rounded-stone', VARIANT_CLASSES[variant], className)} {...props} />;
}
