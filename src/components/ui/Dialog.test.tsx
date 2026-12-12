import { useState, type ReactElement } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '@/test/a11y';
import { Button } from './Button';
import { Dialog } from './Dialog';

function DialogHarness({ destructive = false }: { readonly destructive?: boolean }): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <Button onClick={() => setOpen(true)}>Openen</Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Bevestiging"
        destructive={destructive}
      >
        <p>Inhoud van dialoog</p>
      </Dialog>
    </div>
  );
}

describe('Dialog', () => {
  it('opens, restores focus on close, and passes axe', async () => {
    const user = userEvent.setup();
    const { container } = render(<DialogHarness />);

    const opener = screen.getByRole('button', { name: 'Openen' });
    opener.focus();
    await user.click(opener);

    const dialog = screen.getByRole('dialog', { name: 'Bevestiging' });
    expect(dialog).toHaveAttribute('open');
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: 'Sluiten' }));
    expect(dialog).not.toHaveAttribute('open');
    expect(opener).toHaveFocus();
  });

  it('closes on backdrop click only when non-destructive', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<DialogHarness destructive={false} />);

    await user.click(screen.getByRole('button', { name: 'Openen' }));
    const dialog = screen.getByRole('dialog', { name: 'Bevestiging' });
    await user.click(dialog);
    expect(dialog).not.toHaveAttribute('open');

    rerender(<DialogHarness destructive />);
    await user.click(screen.getByRole('button', { name: 'Openen' }));
    await user.click(screen.getByRole('dialog', { name: 'Bevestiging' }));
    expect(screen.getByRole('dialog', { name: 'Bevestiging' })).toHaveAttribute('open');
  });
});
