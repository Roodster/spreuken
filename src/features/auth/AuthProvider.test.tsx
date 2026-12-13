import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactElement, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DisabledAuthService } from '@/data/local/DisabledAuthService';
import { InMemoryAuthService } from '@/data/memory/InMemoryAuthService';
import type { AuthResult, AuthUser } from '@/domain/auth';
import { logger } from '@/lib/logger';
import { AuthProvider } from './AuthProvider';
import { useAuth } from './useAuth';

function AuthProbe(): ReactElement {
  const { state, signInWithGoogle, signOut, deleteAccount } = useAuth();
  const [lastResult, setLastResult] = useState<AuthResult | null>(null);

  return (
    <div>
      <p data-testid="status">{state.status}</p>
      {state.status === 'signed-in' ? <p data-testid="uid">{state.user.uid}</p> : null}
      {lastResult ? (
        <p data-testid="result">{lastResult.ok ? 'ok' : `err:${lastResult.code}`}</p>
      ) : null}
      <button
        type="button"
        onClick={() => {
          void signInWithGoogle();
        }}
      >
        google
      </button>
      <button
        type="button"
        onClick={() => {
          void signOut();
        }}
      >
        signout
      </button>
      <button
        type="button"
        onClick={() => {
          void deleteAccount().then(setLastResult);
        }}
      >
        delete
      </button>
    </div>
  );
}

describe('AuthProvider', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('transitions loading -> signed-out -> signed-in -> signed-out and cleans up on unmount', async () => {
    const user = userEvent.setup();
    const service = new InMemoryAuthService({ deferInitialEmit: true });
    const unsubscribeSpy = vi.fn();
    const originalSubscribe = service.subscribe.bind(service);
    vi.spyOn(service, 'subscribe').mockImplementation((listener) => {
      const unsub = originalSubscribe(listener);
      return () => {
        unsubscribeSpy();
        unsub();
      };
    });

    const { unmount } = render(
      <AuthProvider authService={service}>
        <AuthProbe />
      </AuthProvider>,
    );

    expect(screen.getByTestId('status')).toHaveTextContent('loading');

    act(() => {
      service.emit(null);
    });
    expect(screen.getByTestId('status')).toHaveTextContent('signed-out');

    await user.click(screen.getByRole('button', { name: 'google' }));
    expect(screen.getByTestId('status')).toHaveTextContent('signed-in');
    expect(screen.getByTestId('uid')).toHaveTextContent('mem-google-1');

    await user.click(screen.getByRole('button', { name: 'signout' }));
    expect(screen.getByTestId('status')).toHaveTextContent('signed-out');

    unmount();
    expect(unsubscribeSpy).toHaveBeenCalledTimes(1);
  });

  it('renders disabled state without subscribing when authService.isEnabled is false', () => {
    const service = new DisabledAuthService();
    const subscribeSpy = vi.spyOn(service, 'subscribe');

    render(
      <AuthProvider authService={service}>
        <AuthProbe />
      </AuthProvider>,
    );

    expect(screen.getByTestId('status')).toHaveTextContent('disabled');
    expect(subscribeSpy).not.toHaveBeenCalled();
  });

  it('runs onBeforeDeleteAccount before deleting the auth account', async () => {
    const user = userEvent.setup();
    const initialUser: AuthUser = {
      uid: 'user-42',
      email: 'jan@voorbeeld.nl',
      displayName: 'Jan',
      providerId: 'google',
    };
    const service = new InMemoryAuthService({ initialUser });
    const order: string[] = [];
    const originalDelete = service.deleteAccount.bind(service);
    vi.spyOn(service, 'deleteAccount').mockImplementation(async () => {
      order.push('auth-delete');
      return originalDelete();
    });

    const onBeforeDeleteAccount = vi.fn((uid: string) => {
      order.push(`pre-delete:${uid}`);
      return Promise.resolve();
    });

    render(
      <AuthProvider authService={service} onBeforeDeleteAccount={onBeforeDeleteAccount}>
        <AuthProbe />
      </AuthProvider>,
    );

    expect(screen.getByTestId('status')).toHaveTextContent('signed-in');

    await user.click(screen.getByRole('button', { name: 'delete' }));

    expect(await screen.findByTestId('result')).toHaveTextContent('ok');
    expect(order).toEqual(['pre-delete:user-42', 'auth-delete']);
    expect(screen.getByTestId('status')).toHaveTextContent('signed-out');
  });

  it('aborts account deletion and returns network-error if onBeforeDeleteAccount rejects', async () => {
    const user = userEvent.setup();
    vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    const initialUser: AuthUser = {
      uid: 'user-99',
      email: 'jan@voorbeeld.nl',
      displayName: null,
      providerId: 'password',
    };
    const service = new InMemoryAuthService({ initialUser });
    const deleteSpy = vi.spyOn(service, 'deleteAccount');
    const onBeforeDeleteAccount = vi.fn(() => Promise.reject(new Error('Firestore unreachable')));

    render(
      <AuthProvider authService={service} onBeforeDeleteAccount={onBeforeDeleteAccount}>
        <AuthProbe />
      </AuthProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'delete' }));

    expect(await screen.findByTestId('result')).toHaveTextContent('err:network-error');
    expect(deleteSpy).not.toHaveBeenCalled();
    expect(screen.getByTestId('status')).toHaveTextContent('signed-in');
  });

  it('throws a clear error when useAuth is called outside AuthProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(() => render(<AuthProbe />)).toThrow(/useAuth must be used within an AuthProvider/);
  });
});
