import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { nl } from '@/i18n/nl';
import { expectNoAxeViolations } from '@/test/a11y';
import { RegionBadge } from './RegionBadge';

describe('RegionBadge', () => {
  it('renders Nederlands for nl and Vlaams for be with zero axe violations', async () => {
    const { container } = render(
      <div>
        <RegionBadge region="nl" />
        <RegionBadge region="be" />
      </div>,
    );

    expect(screen.getByText(nl.phraseRegion.nl.label)).toBeInTheDocument();
    expect(screen.getByText(nl.phraseRegion.be.label)).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});
