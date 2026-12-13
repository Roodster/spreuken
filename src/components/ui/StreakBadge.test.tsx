import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { nl } from '@/i18n/nl';
import { expectNoAxeViolations } from '@/test/a11y';
import { StreakBadge } from './StreakBadge';

describe('StreakBadge', () => {
  it('shows prompt text when days is 0', async () => {
    const { container } = render(<StreakBadge days={0} />);

    expect(screen.getByText(nl.streak.none)).toBeInTheDocument();
    expect(container.querySelector('svg')).toBeNull();
    await expectNoAxeViolations(container);
  });

  it('renders Flame icon, tabular count, accessible streak label, and pop animation on animateNew', async () => {
    const { container } = render(<StreakBadge days={7} animateNew />);

    expect(screen.getByText(nl.streak.days(7))).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    const icon = container.querySelector('svg');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(container.firstElementChild?.className).toContain('animate-streak-pop');
    await expectNoAxeViolations(container);
  });
});
