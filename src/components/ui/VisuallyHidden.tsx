import type { ComponentPropsWithoutRef, ReactElement } from 'react';
import { clsx } from 'clsx';

export type VisuallyHiddenProps = ComponentPropsWithoutRef<'span'>;

export function VisuallyHidden({ className, ...props }: VisuallyHiddenProps): ReactElement {
  return <span className={clsx('sr-only', className)} {...props} />;
}
