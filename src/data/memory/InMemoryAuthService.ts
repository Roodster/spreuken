import type { AuthService, AuthStateListener } from '@/data/ports';
import {
  MIN_PASSWORD_LENGTH,
  isValidEmailFormat,
  normalizeEmail,
  type AuthErrorCode,
  type AuthResult,
  type AuthUser,
} from '@/domain/auth';

export interface InMemoryAuthServiceOptions {
  readonly initialUser?: AuthUser | null;
  readonly isEnabled?: boolean;
  readonly deferInitialEmit?: boolean;
  readonly googleUser?: AuthUser;
}

const DEFAULT_GOOGLE_USER: AuthUser = {
  uid: 'mem-google-1',
  email: 'jan@voorbeeld.nl',
  displayName: 'Jan Jansen',
  providerId: 'google',
};

/**
 * Deterministic in-memory AuthService for unit and component tests.
 * Supports initial state, deferred emission (to test loading UI), error injection, and call recording.
 */
export class InMemoryAuthService implements AuthService {
  public readonly isEnabled: boolean;

  private currentUser: AuthUser | null;
  private readonly deferInitialEmit: boolean;
  private readonly googleUser: AuthUser;
  private readonly listeners = new Set<AuthStateListener>();
  private readonly accounts = new Map<
    string,
    { readonly uid: string; readonly password: string }
  >();
  private nextError: AuthErrorCode | null = null;
  private readonly recordedCalls: string[] = [];

  public constructor(options: InMemoryAuthServiceOptions = {}) {
    this.isEnabled = options.isEnabled ?? true;
    this.currentUser = options.initialUser ?? null;
    this.deferInitialEmit = options.deferInitialEmit ?? false;
    this.googleUser = options.googleUser ?? DEFAULT_GOOGLE_USER;
  }

  public get calls(): readonly string[] {
    return this.recordedCalls;
  }

  public failNextWith(code: AuthErrorCode): void {
    this.nextError = code;
  }

  public emit(user: AuthUser | null): void {
    this.currentUser = user;
    for (const listener of this.listeners) {
      listener(user);
    }
  }

  public subscribe(listener: AuthStateListener): () => void {
    this.listeners.add(listener);
    if (!this.deferInitialEmit) {
      listener(this.currentUser);
    }
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getCurrentUser(): AuthUser | null {
    return this.currentUser;
  }

  public signInWithGoogle(): Promise<AuthResult<AuthUser>> {
    this.recordedCalls.push('signInWithGoogle');
    const injected = this.consumeError();
    if (injected) {
      return Promise.resolve({ ok: false, code: injected });
    }
    this.emit(this.googleUser);
    return Promise.resolve({ ok: true, value: this.googleUser });
  }

  public signInWithEmail(email: string, password: string): Promise<AuthResult<AuthUser>> {
    const normalized = normalizeEmail(email);
    this.recordedCalls.push(`signInWithEmail:${normalized}`);
    const injected = this.consumeError();
    if (injected) {
      return Promise.resolve({ ok: false, code: injected });
    }
    if (!isValidEmailFormat(normalized)) {
      return Promise.resolve({ ok: false, code: 'invalid-email' });
    }
    const existing = this.accounts.get(normalized);
    if (existing?.password !== password) {
      return Promise.resolve({ ok: false, code: 'invalid-credentials' });
    }
    const user: AuthUser = {
      uid: existing.uid,
      email: normalized,
      displayName: null,
      providerId: 'password',
    };
    this.emit(user);
    return Promise.resolve({ ok: true, value: user });
  }

  public registerWithEmail(email: string, password: string): Promise<AuthResult<AuthUser>> {
    const normalized = normalizeEmail(email);
    this.recordedCalls.push(`registerWithEmail:${normalized}`);
    const injected = this.consumeError();
    if (injected) {
      return Promise.resolve({ ok: false, code: injected });
    }
    if (!isValidEmailFormat(normalized)) {
      return Promise.resolve({ ok: false, code: 'invalid-email' });
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      return Promise.resolve({ ok: false, code: 'weak-password' });
    }
    if (this.accounts.has(normalized)) {
      return Promise.resolve({ ok: false, code: 'email-already-in-use' });
    }
    const uid = `mem-email-${String(this.accounts.size + 1)}`;
    this.accounts.set(normalized, { uid, password });
    const user: AuthUser = {
      uid,
      email: normalized,
      displayName: null,
      providerId: 'password',
    };
    this.emit(user);
    return Promise.resolve({ ok: true, value: user });
  }

  public sendPasswordReset(email: string): Promise<AuthResult> {
    const normalized = normalizeEmail(email);
    this.recordedCalls.push(`sendPasswordReset:${normalized}`);
    const injected = this.consumeError();
    if (injected) {
      return Promise.resolve({ ok: false, code: injected });
    }
    if (!isValidEmailFormat(normalized)) {
      return Promise.resolve({ ok: false, code: 'invalid-email' });
    }
    return Promise.resolve({ ok: true, value: undefined });
  }

  public signOut(): Promise<AuthResult> {
    this.recordedCalls.push('signOut');
    const injected = this.consumeError();
    if (injected) {
      return Promise.resolve({ ok: false, code: injected });
    }
    this.emit(null);
    return Promise.resolve({ ok: true, value: undefined });
  }

  public deleteAccount(): Promise<AuthResult> {
    this.recordedCalls.push('deleteAccount');
    const injected = this.consumeError();
    if (injected) {
      return Promise.resolve({ ok: false, code: injected });
    }
    if (this.currentUser?.email && this.currentUser.providerId === 'password') {
      this.accounts.delete(this.currentUser.email);
    }
    this.emit(null);
    return Promise.resolve({ ok: true, value: undefined });
  }

  private consumeError(): AuthErrorCode | null {
    if (!this.isEnabled) {
      return 'auth-disabled';
    }
    const err = this.nextError;
    this.nextError = null;
    return err;
  }
}
