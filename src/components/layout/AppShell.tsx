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
        className="t-ui focus:top-f3 focus:left-f3 focus:rounded-stone focus:bg-lapis focus:px-f4 focus:py-f2 focus:text-on-lapis focus:shadow-relief-md sr-only focus:not-sr-only focus:fixed focus:z-(--z-toast) focus:font-semibold"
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
              ? 'animate-route-enter mx-auto max-w-6xl pt-[calc(var(--gutter)+env(safe-area-inset-top))] pr-[calc(var(--gutter)+env(safe-area-inset-right))] pb-[calc(var(--spacing-f5)+env(safe-area-inset-bottom))] pl-[calc(var(--gutter)+env(safe-area-inset-left))]'
              : 'animate-route-enter mx-auto max-w-6xl pt-[calc(var(--gutter)+env(safe-area-inset-top))] pr-[calc(var(--gutter)+env(safe-area-inset-right))] pb-[calc(var(--nav-h)+env(safe-area-inset-bottom)+var(--spacing-f4))] pl-[calc(var(--gutter)+env(safe-area-inset-left))]'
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
