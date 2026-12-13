import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Providers } from '@/app/Providers';
import { InMemoryAuthService } from '@/data/memory/InMemoryAuthService';
import { InMemoryProgressRepository } from '@/data/memory/InMemoryProgressRepository';
import { InMemoryRemoteProgressRepository } from '@/data/memory/InMemoryRemoteProgressRepository';
import type { AuthUser } from '@/domain/auth';
import { createEmptyProgress, setKnown, touchUpdatedAt } from '@/domain/progress';
import { nl } from '@/i18n/nl';
import { logger } from '@/lib/logger';
import { useProgress } from './useProgress';

function ProgressProbe(): ReactElement {
  const { state, syncStatus, reload, setKnown: markKnown, toggleFavorite } = useProgress();
  if (state.status === 'loading') {
    return <span>loading</span>;
  }
  if (state.status === 'error') {
    return (
      <div>
        <span>error</span>
        <button type="button" onClick={reload}>
          retry
        </button>
      </div>
    );
  }
  return (
    <div>
      <span data-testid="save-status">{state.saveStatus}</span>
      <span data-testid="sync-status">{syncStatus}</span>
      <span data-testid="known">{state.progress.known.join(',')}</span>
      <button type="button" onClick={() => markKnown('spreuk-1', true)}>
        mark-known
      </button>
      <button type="button" onClick={() => toggleFavorite('spreuk-1')}>
        fav
      </button>
    </div>
  );
}

describe('ProgressProvider', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(logger, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('handles load failure and reload, debounces saves, and flushes on pagehide', async () => {
    const user = userEvent.setup({ delay: null });
    const repo = new InMemoryProgressRepository();
    repo.failNextLoad();

    render(
      <Providers
        services={{
          clock: () => new Date(2026, 5, 10, 12, 0, 0),
          createProgressRepository: () => repo,
          createAuthService: () => new InMemoryAuthService(),
          createRemoteProgressRepository: () => null,
        }}
      >
        <ProgressProbe />
      </Providers>,
    );

    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByText('error')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'retry' }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByTestId('save-status')).toHaveTextContent('idle');

    await user.click(screen.getByRole('button', { name: 'mark-known' }));
    expect(repo.savedCalls).toHaveLength(0);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(repo.savedCalls).toHaveLength(1);
    expect(repo.getSnapshot().known).toEqual(['spreuk-1']);

    // Flush immediately on pagehide before debounce completes
    await user.click(screen.getByRole('button', { name: 'fav' }));
    expect(repo.savedCalls).toHaveLength(1);
    await act(async () => {
      window.dispatchEvent(new Event('pagehide'));
      await Promise.resolve();
    });
    expect(repo.savedCalls).toHaveLength(2);
    expect(repo.getSnapshot().favorites).toEqual(['spreuk-1']);
  });

  it('shows save-failed toast on error and recovers on next change', async () => {
    const user = userEvent.setup({ delay: null });
    const repo = new InMemoryProgressRepository();
    repo.failNextSave();

    render(
      <Providers
        services={{
          clock: () => new Date(2026, 5, 10, 12, 0, 0),
          createProgressRepository: () => repo,
          createAuthService: () => new InMemoryAuthService(),
          createRemoteProgressRepository: () => null,
        }}
      >
        <ProgressProbe />
      </Providers>,
    );

    await act(async () => {
      await Promise.resolve();
    });

    await user.click(screen.getByRole('button', { name: 'mark-known' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    expect(screen.getByTestId('save-status')).toHaveTextContent('error');
    expect(screen.getByRole('alert')).toHaveTextContent(nl.errors.saveFailed);

    // Next change retries and succeeds
    await user.click(screen.getByRole('button', { name: 'fav' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    expect(screen.getByTestId('save-status')).toHaveTextContent('idle');
    expect(repo.savedCalls).toHaveLength(1);
  });

  it('debounces cloud saves at 1500 ms, retries on online event, and refreshes on stale visibility return', async () => {
    const user = userEvent.setup({ delay: null });
    const signedInUser: AuthUser = {
      uid: 'uid-cloud-probe',
      email: 'probe@voorbeeld.nl',
      displayName: 'Probe',
      providerId: 'google',
    };
    const authService = new InMemoryAuthService({ initialUser: signedInUser });
    const repo = new InMemoryProgressRepository();
    const remoteRepo = new InMemoryRemoteProgressRepository({
      'uid-cloud-probe': touchUpdatedAt(createEmptyProgress(), '2026-06-10T12:00:00.000Z'),
    });
    let currentTime = new Date('2026-06-10T12:00:00.000Z');

    render(
      <Providers
        services={{
          clock: () => currentTime,
          createProgressRepository: () => repo,
          createAuthService: () => authService,
          createRemoteProgressRepository: () => remoteRepo,
        }}
      >
        <ProgressProbe />
      </Providers>,
    );

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByTestId('sync-status')).toHaveTextContent('synced');

    // Go offline, make edit -> 1500ms debounce marks status offline
    remoteRepo.setOffline(true);
    await user.click(screen.getByRole('button', { name: 'mark-known' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });
    expect(screen.getByTestId('sync-status')).toHaveTextContent('offline');

    // Come back online -> window online event flushes dirty progress automatically
    remoteRepo.setOffline(false);
    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByTestId('sync-status')).toHaveTextContent('synced');
    expect(remoteRepo.getSnapshot('uid-cloud-probe')?.known).toEqual(['spreuk-1']);

    // Simulate edit from another device and return to tab after > 60 seconds
    const fromOtherDevice = touchUpdatedAt(
      setKnown(
        remoteRepo.getSnapshot('uid-cloud-probe') ?? createEmptyProgress(),
        'remote-2',
        true,
      ),
      '2026-06-10T12:02:00.000Z',
    );
    remoteRepo.setSnapshot('uid-cloud-probe', fromOtherDevice);
    currentTime = new Date('2026-06-10T12:02:30.000Z');

    await act(async () => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: 'visible',
      });
      document.dispatchEvent(new Event('visibilitychange'));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByTestId('known')).toHaveTextContent('remote-2,spreuk-1');
  });
});
