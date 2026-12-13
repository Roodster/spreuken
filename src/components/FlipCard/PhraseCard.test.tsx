import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { nl } from '@/i18n/nl';
import { expectNoAxeViolations } from '@/test/a11y';
import { makePhrase } from '@/test/factories';
import { PhraseCard } from './PhraseCard';

describe('PhraseCard', () => {
  it('renders localized type label and phrase on the front, and meaning and example on the back', async () => {
    const phrase = makePhrase({
      type: 'idiom',
      text: 'De kat uit de boom kijken',
      meaning: 'Eerst afwachten voordat je handelt.',
      example: 'Hij keek eerst de kat uit de boom.',
    });

    const { container, rerender } = render(
      <PhraseCard phrase={phrase} flipped={false} onFlippedChange={vi.fn()} size="hero" />,
    );

    expect(screen.getAllByText(nl.phraseType.idiom.singular).length).toBeGreaterThanOrEqual(1);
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
