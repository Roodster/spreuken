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
  readonly initialPassword?: string;
  readonly isEnabled?: boolean;
  readonly isMock?: boolean;
  readonly deferInitialEmit?: boolean;
}

const DEFAULT_INITIAL_PASSWORD = 'wachtwoord123';

/**
 * Deterministic in-memory AuthService for unit and component tests.
 * Supports initial state, deferred emission (to test loading UI), error injection, and call recording.
 */
export class InMemoryAuthService implements AuthService {
  public readonly isEnabled: boolean;
  public readonly isMock: boolean;

  private currentUser: AuthUser | null;
  private readonly deferInitialEmit: boolean;
  private readonly listeners = new Set<AuthStateListener>();
  private readonly accounts = new Map<
    string,
    { readonly uid: string; readonly password: string }
  >();
  private readonly resetCodes = new Map<string, string>();
  private nextError: AuthErrorCode | null = null;
  private readonly recordedCalls: string[] = [];

  public constructor(options: InMemoryAuthServiceOptions = {}) {
    this.isEnabled = options.isEnabled ?? true;
    this.isMock = options.isMock ?? false;
    this.currentUser = options.initialUser ?? null;
    this.deferInitialEmit = options.deferInitialEmit ?? false;

    if (options.initialUser?.email) {
      this.accounts.set(normalizeEmail(options.initialUser.email), {
        uid: options.initialUser.uid,
        password: options.initialPassword ?? DEFAULT_INITIAL_PASSWORD,
      });
    }
  }

  public get calls(): readonly string[] {
    return this.recordedCalls;
  }

  public failNextWith(code: AuthErrorCode): void {
    this.nextError = code;
  }

  public seedAccount(email: string, password: string, uid?: string): void {
    const normalized = normalizeEmail(email);
    this.accounts.set(normalized, {
      uid: uid ?? `mem-email-${String(this.accounts.size + 1)}`,
      password,
    });
  }

  public seedResetCode(oobCode: string, email: string): void {
    this.resetCodes.set(oobCode.trim(), normalizeEmail(email));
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
    if (this.accounts.has(normalized)) {
      this.resetCodes.set(`mem-reset-${normalized}`, normalized);
    }
    return Promise.resolve({ ok: true, value: undefined });
  }

  public verifyPasswordResetCode(oobCode: string): Promise<AuthResult<string>> {
    const trimmed = oobCode.trim();
    this.recordedCalls.push(`verifyPasswordResetCode:${trimmed}`);
    const injected = this.consumeError();
    if (injected) {
      return Promise.resolve({ ok: false, code: injected });
    }
    const email = this.resetCodes.get(trimmed);
    if (!email || !this.accounts.has(email)) {
      return Promise.resolve({ ok: false, code: 'invalid-action-code' });
    }
    return Promise.resolve({ ok: true, value: email });
  }

  public confirmPasswordReset(oobCode: string, newPassword: string): Promise<AuthResult> {
    const trimmed = oobCode.trim();
    this.recordedCalls.push(`confirmPasswordReset:${trimmed}`);
    const injected = this.consumeError();
    if (injected) {
      return Promise.resolve({ ok: false, code: injected });
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      return Promise.resolve({ ok: false, code: 'weak-password' });
    }
    const email = this.resetCodes.get(trimmed);
    const account = email ? this.accounts.get(email) : undefined;
    if (!email || !account) {
      return Promise.resolve({ ok: false, code: 'invalid-action-code' });
    }
    this.accounts.set(email, { uid: account.uid, password: newPassword });
    this.resetCodes.delete(trimmed);
    return Promise.resolve({ ok: true, value: undefined });
  }

  public reauthenticateWithPassword(currentPassword: string): Promise<AuthResult> {
    this.recordedCalls.push('reauthenticateWithPassword');
    const injected = this.consumeError();
    if (injected) {
      return Promise.resolve({ ok: false, code: injected });
    }
    const email = this.currentUser?.email ? normalizeEmail(this.currentUser.email) : null;
    if (!email) {
      return Promise.resolve({ ok: false, code: 'requires-recent-login' });
    }
    const account = this.accounts.get(email);
    if (account?.password !== currentPassword) {
      return Promise.resolve({ ok: false, code: 'invalid-credentials' });
    }
    return Promise.resolve({ ok: true, value: undefined });
  }

  public async changePassword(currentPassword: string, newPassword: string): Promise<AuthResult> {
    this.recordedCalls.push('changePassword');
    const injected = this.consumeError();
    if (injected) {
      return { ok: false, code: injected };
    }
    const reauth = await this.reauthenticateWithPassword(currentPassword);
    if (!reauth.ok) {
      return reauth;
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      return { ok: false, code: 'weak-password' };
    }
    const email = this.currentUser?.email ? normalizeEmail(this.currentUser.email) : null;
    const account = email ? this.accounts.get(email) : undefined;
    if (!email || !account) {
      return { ok: false, code: 'requires-recent-login' };
    }
    this.accounts.set(email, { uid: account.uid, password: newPassword });
    return { ok: true, value: undefined };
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
    if (this.currentUser?.email) {
      const normalized = normalizeEmail(this.currentUser.email);
      this.accounts.delete(normalized);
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
