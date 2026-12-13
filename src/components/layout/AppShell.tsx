import type { ReactElement, ReactNode } from 'react';
import { Outlet, ScrollRestoration, useLocation } from 'react-router';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useRouteFocus } from '@/hooks/useRouteFocus';
import { nl } from '@/i18n/nl';
import { SideRail } from './SideRail';
import { TabBar } from './TabBar';

const DESKTOP_BREAKPOINT = '(min-width: 1024px)';

export interface AppShellProps {
  readonly children?: ReactNode;
}

export function AppShell({ children }: AppShellProps): ReactElement {
  const isDesktop = useMediaQuery(DESKTOP_BREAKPOINT);
  const { pathname } = useLocation();
  useRouteFocus();

  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="t-ui focus:bg-accent focus:text-on-accent focus:shadow-elev-md sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-(--z-toast) focus:rounded-md focus:px-4 focus:py-2 focus:font-medium"
      >
        {nl.nav.skipToContent}
      </a>

      {isDesktop ? <SideRail /> : null}

      <main
        id="main"
        tabIndex={-1}
        className={
          isDesktop ? 'min-h-dvh pl-(--rail-w) focus:outline-none' : 'min-h-dvh focus:outline-none'
        }
      >
        <div
          key={pathname}
          className={
            isDesktop
              ? 'animate-route-enter mx-auto max-w-(--content-max) pt-[calc(var(--gutter)+env(safe-area-inset-top))] pr-[calc(var(--gutter)+env(safe-area-inset-right))] pb-[calc(2rem+env(safe-area-inset-bottom))] pl-[calc(var(--gutter)+env(safe-area-inset-left))]'
              : 'animate-route-enter mx-auto max-w-(--content-max) pt-[calc(var(--gutter)+env(safe-area-inset-top))] pr-[calc(var(--gutter)+env(safe-area-inset-right))] pb-[calc(var(--nav-h)+env(safe-area-inset-bottom)+1.5rem)] pl-[calc(var(--gutter)+env(safe-area-inset-left))]'
          }
        >
          {children ?? <Outlet />}
        </div>
      </main>

      {!isDesktop ? <TabBar /> : null}
      <ScrollRestoration />
    </div>
  );
}
