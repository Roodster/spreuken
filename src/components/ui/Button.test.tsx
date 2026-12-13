import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '@/test/a11y';
import { Button } from './Button';

describe('Button', () => {
  it('invokes onClick when enabled and blocks clicks when disabled or loading', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    const { rerender, container } = render(<Button onClick={onClick}>Actie</Button>);
    await expectNoAxeViolations(container);

    const btn = screen.getByRole('button', { name: 'Actie' });
    await user.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button onClick={onClick} loading>
        Actie
      </Button>,
    );
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
    await user.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button onClick={onClick} disabled variant="secondary">
        Actie
      </Button>,
    );
    expect(btn).toBeDisabled();
    expect(btn.className).toContain('opacity-45');
  });
});
