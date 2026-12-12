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
    <div className={clsx('gap-f1 flex flex-col', className)}>
      <div className="gap-f2 flex items-center justify-between">
        <span className="t-ui-sm text-ink-muted">{label}</span>
        {valueText ? <span className="t-ui-sm text-ink">{valueText}</span> : null}
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={clamped}
        aria-valuetext={valueText}
        className="recess rounded-chip bg-marble-sunken h-3 w-full overflow-hidden"
      >
        <div
          className="hatch bg-lapis ease-stone h-full w-full origin-left scale-x-(--progress-ratio) transition-transform duration-(--dur-fade)"
          style={fillVars}
        />
      </div>
    </div>
  );
}
