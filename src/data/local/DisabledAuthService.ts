import type { AuthService, AuthStateListener } from '@/data/ports';
import type { AuthResult, AuthUser } from '@/domain/auth';

const DISABLED_RESULT: AuthResult<never> = { ok: false, code: 'auth-disabled' };

/**
 * No-op AuthService used when VITE_BACKEND=local and VITE_AUTH_MODE=auto.
 */
export class DisabledAuthService implements AuthService {
  public readonly isEnabled = false;

  public subscribe(listener: AuthStateListener): () => void {
    listener(null);
    return () => undefined;
  }

  public getCurrentUser(): AuthUser | null {
    return null;
  }

  public signInWithGoogle(): Promise<AuthResult<AuthUser>> {
    return Promise.resolve(DISABLED_RESULT);
  }

  public signInWithEmail(): Promise<AuthResult<AuthUser>> {
    return Promise.resolve(DISABLED_RESULT);
  }

  public registerWithEmail(): Promise<AuthResult<AuthUser>> {
    return Promise.resolve(DISABLED_RESULT);
  }

  public sendPasswordReset(): Promise<AuthResult> {
    return Promise.resolve(DISABLED_RESULT);
  }

  public signOut(): Promise<AuthResult> {
    return Promise.resolve(DISABLED_RESULT);
  }

  public deleteAccount(): Promise<AuthResult> {
    return Promise.resolve(DISABLED_RESULT);
  }
}
