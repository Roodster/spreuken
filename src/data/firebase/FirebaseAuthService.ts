import type { ActionCodeSettings, User as FirebaseUser } from 'firebase/auth';
import type { AuthService, AuthStateListener } from '@/data/ports';
import { normalizeEmail, type AuthResult, type AuthUser } from '@/domain/auth';
import { logger } from '@/lib/logger';
import { isFirebaseErrorCode, mapFirebaseAuthError } from './authErrors';
import { getFirebaseAuth, type FirebaseConfig } from './firebaseApp';

const SETTINGS_RETURN_PATH = '/instellingen';
const USER_NOT_FOUND_CODE = 'auth/user-not-found';

function mapFirebaseUser(user: FirebaseUser): AuthUser {
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
  };
}

function buildResetActionCodeSettings(): ActionCodeSettings | undefined {
  if (typeof window !== 'undefined' && window.location.origin.startsWith('http')) {
    return { url: `${window.location.origin}${SETTINGS_RETURN_PATH}` };
  }
  return undefined;
}

/**
 * Email & Password Firebase Auth adapter that lazily loads firebase/app and firebase/auth only
 * when invoked.
 */
export class FirebaseAuthService implements AuthService {
  public readonly isEnabled = true;
  public readonly isMock = false;

  private readonly config: FirebaseConfig;
  private readonly listeners = new Set<AuthStateListener>();
  private currentUser: AuthUser | null = null;
  private hasInitialAuthEvent = false;
  private unsubscribeFirebase: (() => void) | null = null;
  private attachPromise: Promise<void> | null = null;

  public constructor(config: FirebaseConfig) {
    this.config = config;
  }

  public subscribe(listener: AuthStateListener): () => void {
    this.listeners.add(listener);
    if (this.hasInitialAuthEvent) {
      listener(this.currentUser);
    }

    void this.ensureAuthListener();

    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) {
        this.unsubscribeFirebase?.();
        this.unsubscribeFirebase = null;
        this.hasInitialAuthEvent = false;
      }
    };
  }

  public getCurrentUser(): AuthUser | null {
    return this.currentUser;
  }

  public async signInWithEmail(email: string, password: string): Promise<AuthResult<AuthUser>> {
    try {
      const [auth, { signInWithEmailAndPassword }] = await Promise.all([
        getFirebaseAuth(this.config),
        import('./firebaseAuthSdk'),
      ]);
      const credential = await signInWithEmailAndPassword(auth, normalizeEmail(email), password);
      const user = mapFirebaseUser(credential.user);
      this.notifyListeners(user);
      this.retryListenerAttachmentIfNeeded();
      return { ok: true, value: user };
    } catch (error: unknown) {
      return { ok: false, code: mapFirebaseAuthError(error) };
    }
  }

  public async registerWithEmail(email: string, password: string): Promise<AuthResult<AuthUser>> {
    try {
      const [auth, { createUserWithEmailAndPassword }] = await Promise.all([
        getFirebaseAuth(this.config),
        import('./firebaseAuthSdk'),
      ]);
      const credential = await createUserWithEmailAndPassword(
        auth,
        normalizeEmail(email),
        password,
      );
      const user = mapFirebaseUser(credential.user);
      this.notifyListeners(user);
      this.retryListenerAttachmentIfNeeded();
      return { ok: true, value: user };
    } catch (error: unknown) {
      return { ok: false, code: mapFirebaseAuthError(error) };
    }
  }

  public async sendPasswordReset(email: string): Promise<AuthResult> {
    try {
      const [auth, { sendPasswordResetEmail }] = await Promise.all([
        getFirebaseAuth(this.config),
        import('./firebaseAuthSdk'),
      ]);
      const actionCodeSettings = buildResetActionCodeSettings();
      const normalized = normalizeEmail(email);
      if (actionCodeSettings) {
        await sendPasswordResetEmail(auth, normalized, actionCodeSettings);
      } else {
        await sendPasswordResetEmail(auth, normalized);
      }
      return { ok: true, value: undefined };
    } catch (error: unknown) {
      if (isFirebaseErrorCode(error, USER_NOT_FOUND_CODE)) {
        return { ok: true, value: undefined };
      }
      return { ok: false, code: mapFirebaseAuthError(error) };
    }
  }

  public async verifyPasswordResetCode(oobCode: string): Promise<AuthResult<string>> {
    try {
      const [auth, { verifyPasswordResetCode }] = await Promise.all([
        getFirebaseAuth(this.config),
        import('./firebaseAuthSdk'),
      ]);
      const email = await verifyPasswordResetCode(auth, oobCode.trim());
      return { ok: true, value: email };
    } catch (error: unknown) {
      return { ok: false, code: mapFirebaseAuthError(error) };
    }
  }

  public async confirmPasswordReset(oobCode: string, newPassword: string): Promise<AuthResult> {
    try {
      const [auth, { confirmPasswordReset }] = await Promise.all([
        getFirebaseAuth(this.config),
        import('./firebaseAuthSdk'),
      ]);
      await confirmPasswordReset(auth, oobCode.trim(), newPassword);
      return { ok: true, value: undefined };
    } catch (error: unknown) {
      return { ok: false, code: mapFirebaseAuthError(error) };
    }
  }

  public async reauthenticateWithPassword(currentPassword: string): Promise<AuthResult> {
    try {
      const [auth, { EmailAuthProvider, reauthenticateWithCredential }] = await Promise.all([
        getFirebaseAuth(this.config),
        import('./firebaseAuthSdk'),
      ]);
      const currentUser = auth.currentUser;
      if (!currentUser?.email) {
        return { ok: false, code: 'requires-recent-login' };
      }
      const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
      await reauthenticateWithCredential(currentUser, credential);
      return { ok: true, value: undefined };
    } catch (error: unknown) {
      return { ok: false, code: mapFirebaseAuthError(error) };
    }
  }

  public async changePassword(currentPassword: string, newPassword: string): Promise<AuthResult> {
    const reauth = await this.reauthenticateWithPassword(currentPassword);
    if (!reauth.ok) {
      return reauth;
    }

    try {
      const [auth, { updatePassword }] = await Promise.all([
        getFirebaseAuth(this.config),
        import('./firebaseAuthSdk'),
      ]);
      if (!auth.currentUser) {
        return { ok: false, code: 'requires-recent-login' };
      }
      await updatePassword(auth.currentUser, newPassword);
      return { ok: true, value: undefined };
    } catch (error: unknown) {
      return { ok: false, code: mapFirebaseAuthError(error) };
    }
  }

  public async signOut(): Promise<AuthResult> {
    try {
      const [auth, { signOut }] = await Promise.all([
        getFirebaseAuth(this.config),
        import('./firebaseAuthSdk'),
      ]);
      await signOut(auth);
      this.notifyListeners(null);
      this.retryListenerAttachmentIfNeeded();
      return { ok: true, value: undefined };
    } catch (error: unknown) {
      return { ok: false, code: mapFirebaseAuthError(error) };
    }
  }

  public async deleteAccount(): Promise<AuthResult> {
    try {
      const [auth, { deleteUser }] = await Promise.all([
        getFirebaseAuth(this.config),
        import('./firebaseAuthSdk'),
      ]);
      if (!auth.currentUser) {
        return { ok: false, code: 'requires-recent-login' };
      }
      await deleteUser(auth.currentUser);
      this.notifyListeners(null);
      this.retryListenerAttachmentIfNeeded();
      return { ok: true, value: undefined };
    } catch (error: unknown) {
      return { ok: false, code: mapFirebaseAuthError(error) };
    }
  }

  private notifyListeners(next: AuthUser | null): void {
    this.currentUser = next;
    this.hasInitialAuthEvent = true;
    for (const listener of this.listeners) {
      listener(next);
    }
  }

  private retryListenerAttachmentIfNeeded(): void {
    if (this.listeners.size > 0 && this.unsubscribeFirebase === null) {
      void this.ensureAuthListener();
    }
  }

  private ensureAuthListener(): Promise<void> {
    if (this.unsubscribeFirebase !== null || this.attachPromise !== null) {
      return this.attachPromise ?? Promise.resolve();
    }

    const promise = (async (): Promise<void> => {
      try {
        const [auth, { onAuthStateChanged }] = await Promise.all([
          getFirebaseAuth(this.config),
          import('./firebaseAuthSdk'),
        ]);

        if (this.listeners.size === 0) {
          return;
        }

        this.unsubscribeFirebase = onAuthStateChanged(auth, (firebaseUser) => {
          this.notifyListeners(firebaseUser ? mapFirebaseUser(firebaseUser) : null);
        });
      } catch (error: unknown) {
        logger.error('Failed to initialize Firebase Auth listener', error);
        if (!this.hasInitialAuthEvent) {
          for (const listener of this.listeners) {
            listener(this.currentUser);
          }
        }
      } finally {
        this.attachPromise = null;
      }
    })();

    this.attachPromise = promise;
    return promise;
  }
}
