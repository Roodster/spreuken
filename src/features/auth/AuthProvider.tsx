import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import type { AuthService } from '@/data/ports';
import type { AuthResult, AuthUser } from '@/domain/auth';
import { logger } from '@/lib/logger';
import { AuthContext, type AuthState } from './useAuth';

export interface AuthProviderProps {
  readonly authService: AuthService;
  readonly onBeforeSignOut?: (uid: string) => Promise<void>;
  readonly onBeforeDeleteAccount?: (uid: string) => Promise<void>;
  readonly children: ReactNode;
}

export function AuthProvider({
  authService,
  onBeforeSignOut,
  onBeforeDeleteAccount,
  children,
}: AuthProviderProps): ReactElement {
  const [state, setState] = useState<AuthState>(() =>
    authService.isEnabled ? { status: 'loading' } : { status: 'disabled' },
  );

  useEffect(() => {
    if (!authService.isEnabled) {
      return undefined;
    }

    const unsubscribe = authService.subscribe((user) => {
      setState(user ? { status: 'signed-in', user } : { status: 'signed-out' });
    });

    return () => {
      unsubscribe();
    };
  }, [authService]);

  const signInWithGoogle = (): Promise<AuthResult<AuthUser>> => authService.signInWithGoogle();

  const signInWithEmail = (email: string, password: string): Promise<AuthResult<AuthUser>> =>
    authService.signInWithEmail(email, password);

  const registerWithEmail = (email: string, password: string): Promise<AuthResult<AuthUser>> =>
    authService.registerWithEmail(email, password);

  const sendPasswordReset = (email: string): Promise<AuthResult> =>
    authService.sendPasswordReset(email);

  const signOut = async (): Promise<AuthResult> => {
    if (state.status === 'signed-in' && onBeforeSignOut) {
      try {
        await onBeforeSignOut(state.user.uid);
      } catch (error: unknown) {
        logger.warn('Pre-sign-out flush failed; continuing with sign-out', error);
      }
    }

    return authService.signOut();
  };

  const deleteAccount = async (): Promise<AuthResult> => {
    if (state.status === 'signed-in' && onBeforeDeleteAccount) {
      try {
        await onBeforeDeleteAccount(state.user.uid);
      } catch (error: unknown) {
        logger.error('Pre-delete account hook failed; aborting account deletion', error);
        return { ok: false, code: 'network-error' };
      }
    }

    return authService.deleteAccount();
  };

  return (
    <AuthContext.Provider
      value={{
        state,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        sendPasswordReset,
        signOut,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
