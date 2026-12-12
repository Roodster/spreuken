import { useState, type ReactElement } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { expectNoAxeViolations } from '@/test/a11y';
import { SegmentedControl } from './SegmentedControl';

const OPTIONS = [
  { value: 'system', label: 'Systeem' },
  { value: 'light', label: 'Licht' },
  { value: 'dark', label: 'Donker' },
] as const;

function ControlledSegmented(): ReactElement {
  const [value, setValue] = useState<'system' | 'light' | 'dark'>('system');
  return <SegmentedControl label="Weergave" options={OPTIONS} value={value} onChange={setValue} />;
}

describe('SegmentedControl', () => {
  it('supports radiogroup keyboard navigation with roving tabindex and passes axe', async () => {
    const user = userEvent.setup();
    const { container } = render(<ControlledSegmented />);

    await expectNoAxeViolations(container);

    const systemRadio = screen.getByRole('radio', { name: 'Systeem' });
    const lightRadio = screen.getByRole('radio', { name: 'Licht' });
    const darkRadio = screen.getByRole('radio', { name: 'Donker' });

    expect(systemRadio).toHaveAttribute('aria-checked', 'true');
    expect(systemRadio).toHaveAttribute('tabindex', '0');
    expect(lightRadio).toHaveAttribute('tabindex', '-1');

    systemRadio.focus();
    await user.keyboard('{ArrowRight}');
    expect(lightRadio).toHaveAttribute('aria-checked', 'true');
    expect(lightRadio).toHaveFocus();

    await user.keyboard('{End}');
    expect(darkRadio).toHaveAttribute('aria-checked', 'true');
    expect(darkRadio).toHaveFocus();

    await user.keyboard('{Home}');
    expect(systemRadio).toHaveAttribute('aria-checked', 'true');
    expect(systemRadio).toHaveFocus();

    await user.keyboard('{ArrowLeft}');
    expect(darkRadio).toHaveAttribute('aria-checked', 'true');
    expect(darkRadio).toHaveFocus();
  });
});
