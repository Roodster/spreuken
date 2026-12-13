import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InMemoryAuthService } from '@/data/memory/InMemoryAuthService';
import { InMemoryProgressRepository } from '@/data/memory/InMemoryProgressRepository';
import { Providers } from '@/app/Providers';
import { nl } from '@/i18n/nl';
import { logger } from '@/lib/logger';
import { useProgress } from './useProgress';

function ProgressProbe(): ReactElement {
  const { state, reload, setKnown, toggleFavorite } = useProgress();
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
      <span data-testid="known">{state.progress.known.join(',')}</span>
      <button type="button" onClick={() => setKnown('spreuk-1', true)}>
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
});
