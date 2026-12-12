import { act, render, type RenderResult } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { Providers } from '@/app/Providers';
import { InMemoryProgressRepository } from '@/data/memory/InMemoryProgressRepository';
import { createEmptyProgress, type Progress } from '@/domain/progress';

export interface RenderWithProvidersOptions {
  readonly initialEntries?: readonly string[];
  readonly initialProgress?: Progress;
  readonly repository?: InMemoryProgressRepository;
  readonly initialDate?: Date;
  readonly routes?: RouteObject[];
}

export interface RenderWithProvidersResult extends RenderResult {
  readonly repository: InMemoryProgressRepository;
  readonly advanceClock: (nextDate: Date) => void;
}

/**
 * Renders UI inside Providers + a memory router with an injected fixed clock and InMemoryProgressRepository.
 */
export function renderWithProviders(
  ui: ReactNode,
  options: RenderWithProvidersOptions = {},
): RenderWithProvidersResult {
  const repository =
    options.repository ??
    new InMemoryProgressRepository(options.initialProgress ?? createEmptyProgress());
  let currentDate = options.initialDate ?? new Date(2026, 5, 15, 10, 0, 0);

  const services = {
    clock: (): Date => currentDate,
    createProgressRepository: (): InMemoryProgressRepository => repository,
  };

  const routes: RouteObject[] = options.routes ?? [{ path: '*', element: ui }];
  const router = createMemoryRouter(routes, {
    initialEntries: options.initialEntries ? [...options.initialEntries] : ['/'],
  });

  const renderResult = render(
    <Providers services={services}>
      <RouterProvider router={router} />
    </Providers>,
  );

  const advanceClock = (nextDate: Date): void => {
    currentDate = nextDate;
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
  };

  return {
    ...renderResult,
    repository,
    advanceClock,
  };
}
