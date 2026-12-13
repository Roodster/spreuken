import type { User as FirebaseUser } from 'firebase/auth';
import type { AuthService, AuthStateListener } from '@/data/ports';
import { normalizeEmail, type AuthProviderId, type AuthResult, type AuthUser } from '@/domain/auth';
import { logger } from '@/lib/logger';
import { mapFirebaseAuthError } from './authErrors';
import { getFirebaseAuth, type FirebaseConfig } from './firebaseApp';

function mapFirebaseUser(user: FirebaseUser): AuthUser {
  const providerId: AuthProviderId =
    user.providerData[0]?.providerId === 'google.com' ? 'google' : 'password';

  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    providerId,
  };
}

/**
 * Firebase Auth adapter that lazily loads firebase/app and firebase/auth only when invoked.
 * Uses signInWithPopup as primary Google sign-in method and maps auth/popup-blocked to a friendly
 * Dutch guidance code to avoid third-party storage partitioning failures on static hosts.
 */
export class FirebaseAuthService implements AuthService {
  public readonly isEnabled = true;

  private readonly config: FirebaseConfig;
  private currentUser: AuthUser | null = null;
  private redirectResolved = false;

  public constructor(config: FirebaseConfig) {
    this.config = config;
  }

  public subscribe(listener: AuthStateListener): () => void {
    let active = true;
    let unsubscribeFirebase: (() => void) | null = null;

    const attach = async (): Promise<void> => {
      try {
        const [auth, { getRedirectResult, onAuthStateChanged }] = await Promise.all([
          getFirebaseAuth(this.config),
          import('firebase/auth'),
        ]);

        if (!active) {
          return;
        }

        if (!this.redirectResolved) {
          this.redirectResolved = true;
          await getRedirectResult(auth).catch((error: unknown) => {
            logger.warn('Ignoring Firebase redirect result error on startup', error);
          });
        }

        if (!active) {
          return;
        }

        unsubscribeFirebase = onAuthStateChanged(auth, (firebaseUser) => {
          this.currentUser = firebaseUser ? mapFirebaseUser(firebaseUser) : null;
          if (active) {
            listener(this.currentUser);
          }
        });
      } catch (error: unknown) {
        logger.error('Failed to initialize Firebase Auth listener', error);
        if (active) {
          listener(null);
        }
      }
    };

    void attach();

    return () => {
      active = false;
      unsubscribeFirebase?.();
      unsubscribeFirebase = null;
    };
  }

  public getCurrentUser(): AuthUser | null {
    return this.currentUser;
  }

  public async signInWithGoogle(): Promise<AuthResult<AuthUser>> {
    try {
      const [auth, { GoogleAuthProvider, signInWithPopup }] = await Promise.all([
        getFirebaseAuth(this.config),
        import('firebase/auth'),
      ]);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const credential = await signInWithPopup(auth, provider);
      const user = mapFirebaseUser(credential.user);
      this.currentUser = user;
      return { ok: true, value: user };
    } catch (error: unknown) {
      return { ok: false, code: mapFirebaseAuthError(error) };
    }
  }

  public async signInWithEmail(email: string, password: string): Promise<AuthResult<AuthUser>> {
    try {
      const [auth, { signInWithEmailAndPassword }] = await Promise.all([
        getFirebaseAuth(this.config),
        import('firebase/auth'),
      ]);
      const credential = await signInWithEmailAndPassword(auth, normalizeEmail(email), password);
      const user = mapFirebaseUser(credential.user);
      this.currentUser = user;
      return { ok: true, value: user };
    } catch (error: unknown) {
      return { ok: false, code: mapFirebaseAuthError(error) };
    }
  }

  public async registerWithEmail(email: string, password: string): Promise<AuthResult<AuthUser>> {
    try {
      const [auth, { createUserWithEmailAndPassword }] = await Promise.all([
        getFirebaseAuth(this.config),
        import('firebase/auth'),
      ]);
      const credential = await createUserWithEmailAndPassword(
        auth,
        normalizeEmail(email),
        password,
      );
      const user = mapFirebaseUser(credential.user);
      this.currentUser = user;
      return { ok: true, value: user };
    } catch (error: unknown) {
      return { ok: false, code: mapFirebaseAuthError(error) };
    }
  }

  public async sendPasswordReset(email: string): Promise<AuthResult> {
    try {
      const [auth, { sendPasswordResetEmail }] = await Promise.all([
        getFirebaseAuth(this.config),
        import('firebase/auth'),
      ]);
      await sendPasswordResetEmail(auth, normalizeEmail(email));
      return { ok: true, value: undefined };
    } catch (error: unknown) {
      return { ok: false, code: mapFirebaseAuthError(error) };
    }
  }

  public async signOut(): Promise<AuthResult> {
    try {
      const [auth, { signOut }] = await Promise.all([
        getFirebaseAuth(this.config),
        import('firebase/auth'),
      ]);
      await signOut(auth);
      this.currentUser = null;
      return { ok: true, value: undefined };
    } catch (error: unknown) {
      return { ok: false, code: mapFirebaseAuthError(error) };
    }
  }

  public async deleteAccount(): Promise<AuthResult> {
    try {
      const [auth, { deleteUser }] = await Promise.all([
        getFirebaseAuth(this.config),
        import('firebase/auth'),
      ]);
      if (!auth.currentUser) {
        return { ok: false, code: 'requires-recent-login' };
      }
      await deleteUser(auth.currentUser);
      this.currentUser = null;
      return { ok: true, value: undefined };
    } catch (error: unknown) {
      return { ok: false, code: mapFirebaseAuthError(error) };
    }
  }
}
