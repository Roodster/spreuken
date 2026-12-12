import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '@/test/a11y';
import { ToggleChip } from './ToggleChip';

describe('ToggleChip', () => {
  it('toggles aria-pressed and passes axe in both states', async () => {
    const user = userEvent.setup();
    const onPressedChange = vi.fn();

    const { rerender, container } = render(
      <ToggleChip pressed={false} onPressedChange={onPressedChange}>
        Spreekwoord
      </ToggleChip>,
    );

    const chip = screen.getByRole('button', { name: 'Spreekwoord' });
    expect(chip).toHaveAttribute('aria-pressed', 'false');
    await expectNoAxeViolations(container);

    await user.click(chip);
    expect(onPressedChange).toHaveBeenCalledWith(true);

    rerender(
      <ToggleChip pressed onPressedChange={onPressedChange}>
        Spreekwoord
      </ToggleChip>,
    );
    expect(chip).toHaveAttribute('aria-pressed', 'true');
    expect(chip.querySelector('svg')).not.toBeNull();
    await expectNoAxeViolations(container);
  });
});
