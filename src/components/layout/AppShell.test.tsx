import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BRAND_MARK_PATH } from '@/components/ui/BrandMark';
import { nl } from '@/i18n/nl';
import { expectNoAxeViolations } from '@/test/a11y';
import { AppShell } from './AppShell';

function renderShell(initialPath: string, isDesktop: boolean): ReturnType<typeof render> {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: isDesktop && query === '(min-width: 1024px)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );

  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: <AppShell />,
        children: [
          { index: true, element: <h1>Vandaag</h1> },
          { path: 'alle', element: <h1>Alle spreuken</h1> },
          { path: 'oefenen', element: <h1>Oefenen</h1> },
          { path: 'instellingen', element: <h1>Instellingen</h1> },
        ],
      },
    ],
    { initialEntries: [initialPath] },
  );

  return render(<RouterProvider router={router} />);
}

describe('AppShell, TabBar and SideRail', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders skip link first, main landmark, mobile TabBar with 4 links and aria-current', async () => {
    const user = userEvent.setup();
    const { container } = renderShell('/alle', false);

    await expectNoAxeViolations(container);

    await user.tab();
    const skipLink = screen.getByRole('link', { name: nl.nav.skipToContent });
    expect(skipLink).toHaveFocus();
    expect(skipLink).toHaveAttribute('href', '#main');

    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
    expect(screen.getByTestId('tab-bar')).toBeInTheDocument();
    expect(screen.queryByTestId('side-rail')).not.toBeInTheDocument();
    expect(screen.queryByText(nl.app.name)).not.toBeInTheDocument();
    expect(container.querySelector(`path[d="${BRAND_MARK_PATH}"]`)).toBeNull();

    const nav = screen.getByRole('navigation', { name: nl.nav.label });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole('link', { name: nl.nav.today })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: nl.nav.all })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: nl.nav.practice })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: nl.nav.settings })).toBeInTheDocument();
  });

  it('renders desktop SideRail at >= 1024px and passes axe', async () => {
    const { container } = renderShell('/', true);

    await expectNoAxeViolations(container);

    const sideRail = screen.getByTestId('side-rail');
    expect(sideRail).toBeInTheDocument();
    expect(screen.queryByTestId('tab-bar')).not.toBeInTheDocument();
    expect(screen.getByText(nl.app.name)).toBeInTheDocument();
    expect(sideRail.querySelector(`path[d="${BRAND_MARK_PATH}"]`)).not.toBeNull();
    expect(screen.getByRole('link', { name: nl.nav.today })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});
