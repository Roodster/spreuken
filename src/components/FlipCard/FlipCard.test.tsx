import { useState, type ReactElement } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '@/test/a11y';
import { FlipCard } from './FlipCard';

function ControlledFlipCard({
  initialFlipped = false,
}: {
  readonly initialFlipped?: boolean;
}): ReactElement {
  const [flipped, setFlipped] = useState(initialFlipped);
  return (
    <FlipCard
      flipped={flipped}
      onFlippedChange={setFlipped}
      front={<p>Voorkant spreuk</p>}
      back={<p>Achterkant betekenis</p>}
      label="Draai de kaart om"
      announceFront="Spreuk getoond"
      announceBack="Betekenis getoond: uitleg"
      shape="arch"
    />
  );
}

describe('FlipCard', () => {
  it('toggles via click, Enter, and Space while managing inert, aria-hidden, and live announcements', async () => {
    const user = userEvent.setup();
    const { container } = render(<ControlledFlipCard />);

    await expectNoAxeViolations(container);

    const button = screen.getByRole('button', { name: 'Draai de kaart om' });
    const liveRegion = screen.getByRole('status');
    const frontFace = container.querySelector('.flip-face-front');
    const backFace = container.querySelector('.flip-face-back');

    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(liveRegion).toBeEmptyDOMElement();
    expect(frontFace).not.toHaveAttribute('inert');
    expect(frontFace).not.toHaveAttribute('aria-hidden');
    expect(backFace).toHaveAttribute('inert');
    expect(backFace).toHaveAttribute('aria-hidden', 'true');

    await user.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(liveRegion).toHaveTextContent('Betekenis getoond: uitleg');
    expect(frontFace).toHaveAttribute('inert');
    expect(frontFace).toHaveAttribute('aria-hidden', 'true');
    expect(backFace).not.toHaveAttribute('inert');
    expect(backFace).not.toHaveAttribute('aria-hidden');
    await expectNoAxeViolations(container);

    button.focus();
    await user.keyboard('{Enter}');
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(liveRegion).toHaveTextContent('Spreuk getoond');

    await user.keyboard(' ');
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(liveRegion).toHaveTextContent('Betekenis getoond: uitleg');
  });

  it('acts as a controlled component without announcing on external prop changes', async () => {
    const user = userEvent.setup();
    const onFlippedChange = vi.fn();

    const { rerender } = render(
      <FlipCard
        flipped={false}
        onFlippedChange={onFlippedChange}
        front={<p>Voor</p>}
        back={<p>Achter</p>}
        label="Draai de kaart om"
        announceFront="Voor"
        announceBack="Achter"
      />,
    );

    const liveRegion = screen.getByRole('status');
    expect(liveRegion).toBeEmptyDOMElement();

    // External prop update (not user-initiated) does not trigger live region
    rerender(
      <FlipCard
        flipped
        onFlippedChange={onFlippedChange}
        front={<p>Voor</p>}
        back={<p>Achter</p>}
        label="Draai de kaart om"
        announceFront="Voor"
        announceBack="Achter"
      />,
    );
    expect(liveRegion).toBeEmptyDOMElement();

    await user.click(screen.getByRole('button', { name: 'Draai de kaart om' }));
    expect(onFlippedChange).toHaveBeenCalledWith(false);
  });
});
