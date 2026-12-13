import type { CSSProperties, ReactElement } from 'react';
import { clsx } from 'clsx';

export interface ProgressBarProps {
  readonly value: number;
  readonly max: number;
  readonly label: string;
  readonly valueText?: string;
  readonly className?: string;
}

export function ProgressBar({
  value,
  max,
  label,
  valueText,
  className,
}: ProgressBarProps): ReactElement {
  const safeMax = max > 0 ? max : 1;
  const clamped = Math.min(Math.max(value, 0), safeMax);
  const ratio = clamped / safeMax;
  const fillVars = { '--progress-ratio': String(ratio) } as CSSProperties;

  return (
    <div className={clsx('flex flex-col gap-1.5', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="t-ui-sm text-text-muted">{label}</span>
        {valueText ? <span className="t-ui-sm text-text tabular-nums">{valueText}</span> : null}
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={clamped}
        aria-valuetext={valueText}
        className="rounded-pill bg-surface-sub h-2 w-full overflow-hidden"
      >
        <div
          className="rounded-pill bg-accent ease-standard h-full w-full origin-left scale-x-(--progress-ratio) transition-transform duration-(--dur-base)"
          style={fillVars}
        />
      </div>
    </div>
  );
}
