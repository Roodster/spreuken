import type { ReactElement } from 'react';
import { clsx } from 'clsx';

export interface PageHeaderProps {
  readonly eyebrow: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly className?: string;
}

export function PageHeader({ eyebrow, title, subtitle, className }: PageHeaderProps): ReactElement {
  return (
    <header className={clsx('flex flex-col gap-1.5', className)}>
      <p className="t-eyebrow">{eyebrow}</p>
      <h1 tabIndex={-1} className="t-title text-text focus:outline-none">
        {title}
      </h1>
      {subtitle ? <p className="t-ui text-text-muted max-w-xl">{subtitle}</p> : null}
    </header>
  );
}
