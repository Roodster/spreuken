import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { nl } from '@/i18n/nl';
import { expectNoAxeViolations } from '@/test/a11y';
import { TallyStreak } from './TallyStreak';

describe('TallyStreak', () => {
  it('shows prompt text when days is 0', async () => {
    const { container } = render(<TallyStreak days={0} />);

    expect(screen.getByText(nl.streak.none)).toBeInTheDocument();
    expect(container.querySelector('svg')).toBeNull();
    await expectNoAxeViolations(container);
  });

  it('draws groups of five up to 15 days and caps SVG at 3 groups', async () => {
    const { container, rerender } = render(<TallyStreak days={7} animateNew />);

    expect(screen.getByText(nl.streak.days(7))).toBeInTheDocument();
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    // 7 strokes * 2 lines (highlight + sanguine) = 14 lines
    expect(svg?.querySelectorAll('line')).toHaveLength(14);
    expect(svg?.querySelectorAll('.animate-tally-draw')).toHaveLength(1);
    await expectNoAxeViolations(container);

    rerender(<TallyStreak days={15} />);
    expect(container.querySelector('svg')?.querySelectorAll('line')).toHaveLength(30);

    // Beyond 15 days: numeral only, no SVG marks
    rerender(<TallyStreak days={16} />);
    expect(container.querySelector('svg')).toBeNull();
    expect(screen.getByText(nl.streak.days(16))).toBeInTheDocument();
  });
});
