import type { RouteObject } from 'react-router';
import { AppShell } from '@/components/layout/AppShell';
import { RouteHydrateFallback } from './RouteHydrateFallback';

/**
 * Builds the application route tree. The `/design` Bottega workshop is included
 * only during development so it is completely tree-shaken from production builds.
 */
export function createAppRoutes(): RouteObject[] {
  const devRoutes: RouteObject[] = import.meta.env.DEV
    ? [
        {
          path: 'design',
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
      HydrateFallback: RouteHydrateFallback,
      children: [
        {
          index: true,
          lazy: async () => {
            const mod = await import('@/features/today/TodayPage');
            return { Component: mod.default };
          },
        },
        {
          path: 'alle',
          lazy: async () => {
            const mod = await import('@/features/browse/BrowsePage');
            return { Component: mod.default };
          },
        },
        {
          path: 'oefenen',
          lazy: async () => {
            const mod = await import('@/features/practice/PracticePage');
            return { Component: mod.default };
          },
        },
        {
          path: 'instellingen',
          lazy: async () => {
            const mod = await import('@/features/settings/SettingsPage');
            return { Component: mod.default };
          },
        },
        ...devRoutes,
        {
          path: '*',
          lazy: async () => {
            const mod = await import('@/app/NotFoundPage');
            return { Component: mod.default };
          },
        },
      ],
    },
  ];
}
