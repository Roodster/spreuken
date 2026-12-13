import type { ReactElement } from 'react';
import { clsx } from 'clsx';
import { BrandMark } from '@/components/ui/BrandMark';
import { nl } from '@/i18n/nl';

export type WordmarkSize = 'sm' | 'md';

export interface WordmarkProps {
  readonly size?: WordmarkSize;
  readonly className?: string;
}

export function Wordmark({ size = 'md', className }: WordmarkProps): ReactElement {
  const isSmall = size === 'sm';

  return (
    <span className={clsx('inline-flex items-center gap-2.5', className)}>
      <BrandMark size={size} decorative />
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
