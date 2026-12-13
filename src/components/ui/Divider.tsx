import type { ReactElement } from 'react';
import { clsx } from 'clsx';

export interface DividerProps {
  readonly className?: string;
}

export function Divider({ className }: DividerProps): ReactElement {
  return <hr aria-hidden="true" className={clsx('border-border border-0 border-t', className)} />;
}
