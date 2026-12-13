import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { nl } from '@/i18n/nl';
import { expectNoAxeViolations } from '@/test/a11y';
import faviconSvg from '../../../public/favicon.svg?raw';
import { BRAND_MARK_PATH, BRAND_MARK_VIEWBOX, BrandMark, type BrandMarkSize } from './BrandMark';

function srgbChannelToLinear(hexByte: number): number {
  const srgb = hexByte / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex: string): number {
  const r = Number.parseInt(hex.slice(1, 3), 16);
  const g = Number.parseInt(hex.slice(3, 5), 16);
  const b = Number.parseInt(hex.slice(5, 7), 16);

  return (
    0.2126 * srgbChannelToLinear(r) +
    0.7152 * srgbChannelToLinear(g) +
    0.0722 * srgbChannelToLinear(b)
  );
}

function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);

  return (lighter + 0.05) / (darker + 0.05);
}

describe('BrandMark', () => {
  it('renders standalone mode with role="img", default app name label, and passes axe', async () => {
    const { container } = render(<BrandMark />);

    const img = screen.getByRole('img', { name: nl.app.name });
    expect(img).toHaveAttribute('viewBox', BRAND_MARK_VIEWBOX);
    expect(container.firstElementChild).not.toHaveAttribute('aria-hidden');

    await expectNoAxeViolations(container);
  });

  it('supports a custom accessible label in standalone mode', async () => {
    const { container } = render(<BrandMark label="Spreuken logo" />);

    expect(screen.getByRole('img', { name: 'Spreuken logo' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('renders decorative mode with aria-hidden="true", no role="img", and passes axe', async () => {
    const { container } = render(<BrandMark decorative />);

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');

    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).not.toHaveAttribute('role');
    expect(svg).not.toHaveAttribute('aria-label');

    await expectNoAxeViolations(container);
  });

  it.each<[BrandMarkSize, string, string]>([
    ['sm', 'size-6', 'rounded-sm'],
    ['md', 'size-7', 'rounded-sm'],
    ['lg', 'size-12', 'rounded-md'],
  ])(
    'renders size="%s" with expected dimensions, exact vector geometry, and zero <text> elements',
    (size, sizeClass, radiusClass) => {
      const { container } = render(<BrandMark size={size} />);

      const wrapper = container.firstElementChild;
      expect(wrapper).toHaveClass(sizeClass, radiusClass);

      const svg = container.querySelector('svg');
      expect(svg).toHaveAttribute('viewBox', BRAND_MARK_VIEWBOX);
      expect(container.querySelectorAll('text')).toHaveLength(0);

      const path = container.querySelector('path');
      expect(path).toHaveAttribute('d', BRAND_MARK_PATH);
      expect(path).toHaveAttribute('fill', 'currentColor');
    },
  );

  it('keeps public/favicon.svg in sync with BRAND_MARK_PATH, clean of external URLs/text, and WCAG AAA', () => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(faviconSvg, 'image/svg+xml');
    const svg = doc.querySelector('svg');

    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('viewBox')).toBe(BRAND_MARK_VIEWBOX);
    expect(doc.querySelectorAll('text')).toHaveLength(0);

    const path = doc.querySelector('path');
    expect(path?.getAttribute('d')).toBe(BRAND_MARK_PATH);

    const groundRect = doc.querySelector('rect[fill]');
    const groundFill = groundRect?.getAttribute('fill');
    const letterFill = path?.getAttribute('fill');

    expect(groundFill).toBe('#091124');
    expect(letterFill).toBe('#7ea6ff');
    expect(contrastRatio(letterFill ?? '', groundFill ?? '')).toBeGreaterThanOrEqual(7);

    // Strip the standard SVG XML namespace declaration before verifying zero external URLs.
    const withoutXmlns = faviconSvg.replace('xmlns="http://www.w3.org/2000/svg"', '');
    expect(withoutXmlns).not.toMatch(/https?:\/\//i);
  });
});
