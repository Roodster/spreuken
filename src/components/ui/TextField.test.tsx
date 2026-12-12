import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '@/test/a11y';
import { TextField } from './TextField';

describe('TextField', () => {
  it('associates label, hint, error alert, and search clear button cleanly', async () => {
    const user = userEvent.setup();
    const onClear = vi.fn();

    const { container } = render(
      <TextField
        type="search"
        label="Zoek spreuken"
        hint="Zoek op tekst of betekenis"
        error="Geen geldige invoer"
        value="kat"
        onChange={() => undefined}
        onClear={onClear}
      />,
    );

    await expectNoAxeViolations(container);

    const input = screen.getByRole('searchbox', { name: 'Zoek spreuken' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Geen geldige invoer');

    await user.click(screen.getByRole('button', { name: 'Zoekveld wissen' }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
