import type { ReactElement } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Link, Outlet, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { useRouteFocus } from './useRouteFocus';

function Layout(): ReactElement {
  useRouteFocus();
  return (
    <div>
      <Link to="/next">Volgende</Link>
      <main>
        <Outlet />
      </main>
    </div>
  );
}

describe('useRouteFocus', () => {
  it('does not move focus on initial load, but moves focus to h1 after client navigation', async () => {
    const user = userEvent.setup();
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: <Layout />,
          children: [
            { index: true, element: <h1 tabIndex={-1}>Start</h1> },
            { path: 'next', element: <h1 tabIndex={-1}>Tweede pagina</h1> },
          ],
        },
      ],
      { initialEntries: ['/'] },
    );

    render(<RouterProvider router={router} />);

    const initialH1 = screen.getByRole('heading', { level: 1, name: 'Start' });
    expect(initialH1).not.toHaveFocus();

    await user.click(screen.getByRole('link', { name: 'Volgende' }));

    const nextH1 = await screen.findByRole('heading', { level: 1, name: 'Tweede pagina' });
    expect(nextH1).toHaveFocus();
  });
});
