import { act, render, type RenderResult } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { Providers } from '@/app/Providers';
import { InMemoryAuthService } from '@/data/memory/InMemoryAuthService';
import { InMemoryProgressRepository } from '@/data/memory/InMemoryProgressRepository';
import type { InMemoryRemoteProgressRepository } from '@/data/memory/InMemoryRemoteProgressRepository';
import type { AuthService, RemoteProgressRepository } from '@/data/ports';
import { createEmptyProgress, type Progress } from '@/domain/progress';

export interface RenderWithProvidersOptions {
  readonly initialEntries?: readonly string[];
  readonly initialProgress?: Progress;
  readonly repository?: InMemoryProgressRepository;
  readonly remoteRepository?: InMemoryRemoteProgressRepository | null;
  readonly authService?: AuthService;
  readonly initialDate?: Date;
  readonly routes?: RouteObject[];
}

export interface RenderWithProvidersResult extends RenderResult {
  readonly repository: InMemoryProgressRepository;
  readonly remoteRepository: InMemoryRemoteProgressRepository | null;
  readonly authService: AuthService;
  readonly advanceClock: (nextDate: Date) => void;
}

/**
 * Renders UI inside Providers + a memory router with an injected fixed clock,
 * InMemoryAuthService, InMemoryProgressRepository, and optional InMemoryRemoteProgressRepository.
 */
export function renderWithProviders(
  ui: ReactNode,
  options: RenderWithProvidersOptions = {},
): RenderWithProvidersResult {
  const repository =
    options.repository ??
    new InMemoryProgressRepository(options.initialProgress ?? createEmptyProgress());
  const remoteRepository = options.remoteRepository ?? null;
  const authService = options.authService ?? new InMemoryAuthService();
  let currentDate = options.initialDate ?? new Date(2026, 5, 15, 10, 0, 0);

  const services = {
    clock: (): Date => currentDate,
    createProgressRepository: (): InMemoryProgressRepository => repository,
    createAuthService: (): AuthService => authService,
    createRemoteProgressRepository: (): RemoteProgressRepository | null => remoteRepository,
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
    remoteRepository,
    authService,
    advanceClock,
  };
}
