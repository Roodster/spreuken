import type { ReactElement } from 'react';
import { clsx } from 'clsx';
import { Ornament } from '@/components/ui/Ornament';

export interface PageHeaderProps {
  readonly eyebrow: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly className?: string;
}

export function PageHeader({ eyebrow, title, subtitle, className }: PageHeaderProps): ReactElement {
  return (
    <header className={clsx('gap-f2 flex flex-col', className)}>
      <p className="t-inscription">{eyebrow}</p>
      <h1 tabIndex={-1} className="t-title text-ink focus:outline-none">
        {title}
      </h1>
      {subtitle ? <p className="t-ui text-ink-muted max-w-xl">{subtitle}</p> : null}
      <Ornament className="mt-f2 max-w-xs" />
    </header>
  );
}
