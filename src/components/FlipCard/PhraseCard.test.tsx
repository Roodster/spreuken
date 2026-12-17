import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { nl } from '@/i18n/nl';
import { expectNoAxeViolations } from '@/test/a11y';
import { makePhrase } from '@/test/factories';
import { PhraseCard } from './PhraseCard';

describe('PhraseCard', () => {
  it('renders localized type and region badges and phrase on front and back without axe violations', async () => {
    const phrase = makePhrase({
      type: 'idiom',
      region: 'be',
      text: 'De pedalen verliezen',
      meaning: 'De controle, rust of concentratie volledig kwijtraken.',
      example: 'Toen alles tegelijk misliep, verloor hij even de pedalen.',
    });

    const { container, rerender } = render(
      <PhraseCard phrase={phrase} flipped={false} onFlippedChange={vi.fn()} size="hero" />,
    );

    expect(screen.getAllByText(nl.phraseType.idiom.singular).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(nl.phraseRegion.be.label).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(phrase.text).length).toBeGreaterThanOrEqual(1);
    await expectNoAxeViolations(container);

    rerender(<PhraseCard phrase={phrase} flipped onFlippedChange={vi.fn()} size="hero" />);

    expect(screen.getByText(nl.card.meaning)).toBeInTheDocument();
    expect(screen.getByText(phrase.meaning)).toBeInTheDocument();
    expect(screen.getByText(nl.card.example)).toBeInTheDocument();
    expect(screen.getByText(phrase.example)).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});
