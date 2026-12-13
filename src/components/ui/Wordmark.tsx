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
    <span className={clsx('text-text inline-flex items-center gap-2.5', className)}>
      <span
        aria-hidden="true"
        className={clsx(
          'bg-accent text-on-accent inline-flex shrink-0 items-center justify-center rounded-sm',
          isSmall ? 'size-5.5' : 'size-7',
        )}
      >
        <svg
          width={isSmall ? 14 : 18}
          height={isSmall ? 14 : 18}
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="3"
            y="2.5"
            width="10"
            height="13"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <path
            d="M8.5 6.5H15C16.1046 6.5 17 7.39543 17 8.5V15.5C17 16.6046 16.1046 17.5 15 17.5H9.5C8.39543 17.5 7.5 16.6046 7.5 15.5V7.5C7.5 6.94772 7.94772 6.5 8.5 6.5Z"
            fill="var(--c-accent)"
            stroke="currentColor"
            strokeWidth="1.75"
          />
        </svg>
      </span>
      <span
        className={clsx(
          'font-ui text-text font-semibold tracking-tight',
          isSmall ? 'text-sm' : 'text-base',
        )}
      >
        {nl.app.name}
      </span>
    </span>
  );
}
