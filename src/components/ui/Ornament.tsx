import type { ReactElement } from 'react';
import { clsx } from 'clsx';

export interface OrnamentProps {
  readonly className?: string;
}

export function Ornament({ className }: OrnamentProps): ReactElement {
  return (
    <div aria-hidden="true" className={clsx('gap-f2 flex items-center justify-center', className)}>
      <span className="bg-vein h-px flex-1" />
      <svg
        width="10"
        height="10"
        viewBox="0 0 10 10"
        fill="none"
        className="text-gold shrink-0"
        aria-hidden="true"
      >
        <path d="M5 1L9 5L5 9L1 5L5 1Z" fill="currentColor" />
      </svg>
      <span className="bg-vein h-px flex-1" />
    </div>
  );
}
