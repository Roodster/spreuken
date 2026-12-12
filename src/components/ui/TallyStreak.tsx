import type { ReactElement } from 'react';
import { clsx } from 'clsx';
import { VisuallyHidden } from '@/components/ui/VisuallyHidden';
import { nl } from '@/i18n/nl';

const MAX_DRAWN_GROUPS = 3;
const GROUP_SIZE = 5;
const MAX_DRAWN_DAYS = MAX_DRAWN_GROUPS * GROUP_SIZE;
const GROUP_WIDTH = 34;
const GROUP_GAP = 10;

export interface TallyStreakProps {
  readonly days: number;
  readonly animateNew?: boolean;
  readonly className?: string;
}

interface StrokeSpec {
  readonly key: string;
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly isNewest: boolean;
}

function buildGroupStrokes(
  groupIndex: number,
  countInGroup: number,
  totalDays: number,
  animateNew: boolean,
): StrokeSpec[] {
  const offsetX = groupIndex * (GROUP_WIDTH + GROUP_GAP);
  const strokes: StrokeSpec[] = [];
  const verticalCount = Math.min(countInGroup, 4);

  for (let i = 0; i < verticalCount; i += 1) {
    const strokeNumber = groupIndex * GROUP_SIZE + i + 1;
    const x = offsetX + 4 + i * 7;
    strokes.push({
      key: `v-${String(strokeNumber)}`,
      x1: x,
      y1: 4,
      x2: x,
      y2: 26,
      isNewest: animateNew && strokeNumber === totalDays,
    });
  }

  if (countInGroup === GROUP_SIZE) {
    const strokeNumber = groupIndex * GROUP_SIZE + GROUP_SIZE;
    strokes.push({
      key: `d-${String(strokeNumber)}`,
      x1: offsetX + 1,
      y1: 23,
      x2: offsetX + 29,
      y2: 7,
      isNewest: animateNew && strokeNumber === totalDays,
    });
  }

  return strokes;
}

export function TallyStreak({
  days,
  animateNew = false,
  className,
}: TallyStreakProps): ReactElement {
  if (days <= 0) {
    return (
      <div className={clsx('gap-f2 inline-flex items-center', className)}>
        <span className="t-ui-sm text-ink-muted">{nl.streak.none}</span>
      </div>
    );
  }

  const drawMarks = days <= MAX_DRAWN_DAYS;
  const groupCount = drawMarks ? Math.ceil(days / GROUP_SIZE) : 0;
  const svgWidth = groupCount * GROUP_WIDTH + Math.max(0, groupCount - 1) * GROUP_GAP;

  const strokes: StrokeSpec[] = [];
  for (let g = 0; g < groupCount; g += 1) {
    const remaining = days - g * GROUP_SIZE;
    const countInGroup = Math.min(remaining, GROUP_SIZE);
    strokes.push(...buildGroupStrokes(g, countInGroup, days, animateNew));
  }

  return (
    <div className={clsx('gap-f3 inline-flex items-center', className)}>
      {drawMarks ? (
        <svg
          width={svgWidth}
          height={30}
          viewBox={`0 0 ${String(svgWidth)} 30`}
          fill="none"
          aria-hidden="true"
          className="shrink-0 overflow-visible"
        >
          {strokes.map((stroke) => (
            <g key={stroke.key}>
              <line
                x1={stroke.x1 + 1}
                y1={stroke.y1 + 1}
                x2={stroke.x2 + 1}
                y2={stroke.y2 + 1}
                stroke="var(--highlight-ink)"
                strokeOpacity="0.45"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <line
                x1={stroke.x1}
                y1={stroke.y1}
                x2={stroke.x2}
                y2={stroke.y2}
                stroke="var(--c-sanguine)"
                strokeWidth="2"
                strokeLinecap="round"
                className={stroke.isNewest ? 'animate-tally-draw' : undefined}
              />
            </g>
          ))}
        </svg>
      ) : null}

      <span aria-hidden="true" className="t-heading text-sanguine tabular-nums">
        {days}
      </span>
      <VisuallyHidden>{nl.streak.days(days)}</VisuallyHidden>
    </div>
  );
}
