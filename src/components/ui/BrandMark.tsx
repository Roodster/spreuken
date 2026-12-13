import type { ReactElement } from 'react';
import { clsx } from 'clsx';
import { nl } from '@/i18n/nl';

export const BRAND_MARK_VIEWBOX = '0 0 64 64';

export const BRAND_MARK_PATH =
  'M 45.8 23.2 C 44.8 16.2 39.4 12 31.8 12 C 23.8 12 18.2 16.6 18.2 23.2 C 18.2 29.2 22.4 32.6 30.2 34.4 L 34.4 35.4 C 37.8 36.2 39.4 37.5 39.4 39.8 C 39.4 42.7 36.6 44.6 32.2 44.6 C 27.6 44.6 24.6 42.4 23.8 38.6 L 16.4 40 C 17.6 47.4 23.6 52 32.2 52 C 41.2 52 47.4 47 47.4 39.8 C 47.4 33.4 43.2 29.8 35.2 28 L 31 27 C 27.6 26.2 26.2 24.9 26.2 22.8 C 26.2 20.2 28.6 18.6 32 18.6 C 35.6 18.6 38.1 20.4 38.8 23.6 Z';

export type BrandMarkSize = 'sm' | 'md' | 'lg';

export interface BrandMarkProps {
  readonly size?: BrandMarkSize;
  readonly decorative?: boolean;
  readonly label?: string;
  readonly className?: string;
}

const SIZE_CLASSES: Record<BrandMarkSize, string> = {
  sm: 'size-6 rounded-sm',
  md: 'size-7 rounded-sm',
  lg: 'size-12 rounded-md',
};

export function BrandMark({
  size = 'md',
  decorative = false,
  label = nl.app.name,
  className,
}: BrandMarkProps): ReactElement {
  return (
    <span
      aria-hidden={decorative ? 'true' : undefined}
      className={clsx(
        'bg-accent-soft text-accent border-border inline-flex shrink-0 items-center justify-center border',
        SIZE_CLASSES[size],
        className,
      )}
    >
      <svg
        viewBox={BRAND_MARK_VIEWBOX}
        className="size-full"
        fill="none"
        aria-hidden={decorative ? 'true' : undefined}
        role={decorative ? undefined : 'img'}
        aria-label={decorative ? undefined : label}
      >
        <path d={BRAND_MARK_PATH} fill="currentColor" />
      </svg>
    </span>
  );
}
