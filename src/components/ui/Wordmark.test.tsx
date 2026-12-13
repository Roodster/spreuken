import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BRAND_MARK_PATH, BRAND_MARK_VIEWBOX } from '@/components/ui/BrandMark';
import { nl } from '@/i18n/nl';
import { expectNoAxeViolations } from '@/test/a11y';
import { Wordmark, type WordmarkSize } from './Wordmark';

describe('Wordmark', () => {
  it('renders the app name once as visible text with no duplicated image label and passes axe', async () => {
    const { container } = render(<Wordmark />);

    expect(screen.getAllByText(nl.app.name)).toHaveLength(1);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();

    await expectNoAxeViolations(container);
  });

  it.each<WordmarkSize>(['sm', 'md'])(
    'embeds the decorative BrandMark path inside aria-hidden="true" for size="%s"',
    async (size) => {
      const { container } = render(<Wordmark size={size} />);

      const hiddenMark = container.querySelector('[aria-hidden="true"]');
      expect(hiddenMark).not.toBeNull();

      const svg = hiddenMark?.querySelector('svg');
      expect(svg).toHaveAttribute('viewBox', BRAND_MARK_VIEWBOX);
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect(svg).not.toHaveAttribute('role');

      const path = svg?.querySelector('path');
      expect(path).toHaveAttribute('d', BRAND_MARK_PATH);

      await expectNoAxeViolations(container);
    },
  );
});
