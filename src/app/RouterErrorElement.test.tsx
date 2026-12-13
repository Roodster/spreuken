import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '@/components/layout/AppShell';
import { nl } from '@/i18n/nl';
import { logger } from '@/lib/logger';
import { RouterErrorElement } from './RouterErrorElement';

describe('RouterErrorElement navigation recovery', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('recovers when clicking the same nav item again or navigating away and returning', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(logger, 'error').mockImplementation(() => undefined);

    let shouldThrow = true;
    function FlakySettings(): ReactElement {
      if (shouldThrow) {
        throw new Error('Simulated settings crash');
      }
      return <h1>Instellingen normaal</h1>;
    }

    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: <AppShell />,
          errorElement: <RouterErrorElement />,
          children: [
            { path: 'alle', element: <h1>Alle spreuken</h1> },
            {
              path: 'instellingen',
              element: <FlakySettings />,
              errorElement: <RouterErrorElement />,
            },
          ],
        },
      ],
      { initialEntries: ['/instellingen'] },
    );

    render(<RouterProvider router={router} />);

    // Error screen is shown
    expect(await screen.findByText(nl.errors.title)).toBeInTheDocument();

    // Once transient error is gone, clicking Instellingen nav link recovers without needing retry
    shouldThrow = false;
    await user.click(screen.getByRole('link', { name: nl.nav.settings }));
    expect(
      await screen.findByRole('heading', { name: 'Instellingen normaal' }),
    ).toBeInTheDocument();

    // Trigger error again, navigate away to Alle, then return to Instellingen -> recovers
    shouldThrow = true;
    await user.click(screen.getByRole('link', { name: nl.nav.all }));
    expect(await screen.findByRole('heading', { name: 'Alle spreuken' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: nl.nav.settings }));
    expect(await screen.findByText(nl.errors.title)).toBeInTheDocument();

    shouldThrow = false;
    await user.click(screen.getByRole('link', { name: nl.nav.all }));
    expect(await screen.findByRole('heading', { name: 'Alle spreuken' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: nl.nav.settings }));
    expect(
      await screen.findByRole('heading', { name: 'Instellingen normaal' }),
    ).toBeInTheDocument();
  });
});
