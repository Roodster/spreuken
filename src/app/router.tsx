import type { RouteObject } from 'react-router';
import { AppShell } from '@/components/layout/AppShell';
import { TodayPage } from '@/features/today/TodayPage';
import { RouteHydrateFallback } from './RouteHydrateFallback';
import { RouterErrorElement } from './RouterErrorElement';

/**
 * Builds the application route tree:
 * - Today stays in the main chunk for instant first render.
 * - Browse, Detail, Practice, Settings and NotFound are lazy chunks with a shared error boundary.
 * - `/design` (Helder design workshop) is included only during development and tree-shaken from production builds.
 */
export function createAppRoutes(): RouteObject[] {
  const devRoutes: RouteObject[] = import.meta.env.DEV
    ? [
        {
          path: 'design',
          errorElement: <RouterErrorElement />,
          lazy: async () => {
            const mod = await import('@/features/design/DesignPage');
            return { Component: mod.default };
          },
        },
      ]
    : [];

  return [
    {
      path: '/',
      element: <AppShell />,
      errorElement: <RouterErrorElement />,
      HydrateFallback: RouteHydrateFallback,
      children: [
        {
          index: true,
          element: <TodayPage />,
          errorElement: <RouterErrorElement />,
        },
        {
          path: 'alle',
          errorElement: <RouterErrorElement />,
          lazy: async () => {
            const mod = await import('@/features/browse/BrowsePage');
            return { Component: mod.default };
          },
        },
        {
          path: 'alle/:id',
          errorElement: <RouterErrorElement />,
          lazy: async () => {
            const mod = await import('@/features/browse/PhraseDetailPage');
            return { Component: mod.default };
          },
        },
        {
          path: 'oefenen',
          errorElement: <RouterErrorElement />,
          lazy: async () => {
            const mod = await import('@/features/practice/PracticePage');
            return { Component: mod.default };
          },
        },
        {
          path: 'oefenen/sessie',
          errorElement: <RouterErrorElement />,
          lazy: async () => {
            const mod = await import('@/features/practice/PracticeSessionPage');
            return { Component: mod.default };
          },
        },
        {
          path: 'instellingen',
          errorElement: <RouterErrorElement />,
          lazy: async () => {
            const mod = await import('@/features/settings/SettingsPage');
            return { Component: mod.default };
          },
        },
        {
          path: 'account/actie',
          errorElement: <RouterErrorElement />,
          lazy: async () => {
            const mod = await import('@/features/auth/AccountActionPage');
            return { Component: mod.default };
          },
        },
        ...devRoutes,
        {
          path: '*',
          errorElement: <RouterErrorElement />,
          lazy: async () => {
            const mod = await import('@/app/NotFoundPage');
            return { Component: mod.default };
          },
        },
      ],
    },
  ];
}
