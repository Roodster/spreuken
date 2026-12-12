import type { ReactElement } from 'react';
import { clsx } from 'clsx';
import { nl } from '@/i18n/nl';

export type WordmarkSize = 'sm' | 'md';

export interface WordmarkProps {
  readonly size?: WordmarkSize;
  readonly className?: string;
}

export function Wordmark({ size = 'md', className }: WordmarkProps): ReactElement {
  const isSmall = size === 'sm';

  return (
    <span className={clsx('gap-f2 text-ink inline-flex items-center', className)}>
      <svg
        width={isSmall ? 24 : 30}
        height={isSmall ? 28 : 34}
        viewBox="0 0 28 32"
        fill="none"
        aria-hidden="true"
        className="text-lapis shrink-0"
      >
        <path
          d="M3 29V14C3 7.925 7.925 3 14 3C20.075 3 25 7.925 25 14V29H3Z"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path
          d="M17.5 12.2C17.1 10.7 15.8 9.8 14 9.8C12 9.8 10.6 10.9 10.6 12.4C10.6 14 12.1 14.7 14.2 15.3C16.5 16 18 16.9 18 19C18 21.1 16.2 22.4 13.8 22.4C11.7 22.4 10.2 21.4 9.7 19.7"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
      <span
        className={clsx(
          'font-inscription font-semibold tracking-widest uppercase',
          isSmall ? 'text-sm' : 'text-lg',
        )}
      >
        {nl.app.name}
      </span>
    </span>
  );
}
