import { z } from 'zod';
import type { AuthService, AuthStateListener } from '@/data/ports';
import {
  MIN_PASSWORD_LENGTH,
  isValidEmailFormat,
  normalizeEmail,
  type AuthResult,
  type AuthUser,
} from '@/domain/auth';
import {
  getSessionStorageItem,
  removeSessionStorageItem,
  setSessionStorageItem,
} from '@/lib/safeStorage';

export const MOCK_AUTH_STORAGE_KEY = 'spreuken:mock-auth:v1';
const MOCK_ACCOUNTS_STORAGE_KEY = 'spreuken:mock-auth-accounts:v1';
export const MOCK_RESETS_STORAGE_KEY = 'spreuken:mock-auth-resets:v1';
const EXPIRED_CODE_PREFIX = 'expired';

const authUserSchema = z.object({
  uid: z.string().min(1),
  email: z.string().nullable(),
  displayName: z.string().nullable(),
});

const storedAccountsSchema = z.record(
  z.string(),
  z.object({
    uid: z.string().min(1),
    password: z.string(),
  }),
);

const storedResetsSchema = z.record(
  z.string(),
  z.object({
    email: z.string().min(1),
  }),
);

type StoredAccounts = Record<string, { readonly uid: string; readonly password: string }>;
type StoredResets = Record<string, { readonly email: string }>;

/**
 * Generates the deterministic mock password-reset code for a normalized email address.
 */
export function createMockResetCode(email: string): string {
  return `mock-reset-${normalizeEmail(email)}`;
}

function loadStoredUser(): AuthUser | null {
  const raw = getSessionStorageItem(MOCK_AUTH_STORAGE_KEY);
  if (!raw) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    const result = authUserSchema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

function persistUser(user: AuthUser | null): void {
  if (user === null) {
    removeSessionStorageItem(MOCK_AUTH_STORAGE_KEY);
    return;
  }
  setSessionStorageItem(MOCK_AUTH_STORAGE_KEY, JSON.stringify(user));
}

function loadStoredAccounts(): StoredAccounts {
  const raw = getSessionStorageItem(MOCK_ACCOUNTS_STORAGE_KEY);
  if (!raw) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    const result = storedAccountsSchema.safeParse(parsed);
    return result.success ? result.data : {};
  } catch {
    return {};
  }
}

function persistAccounts(accounts: StoredAccounts): void {
  setSessionStorageItem(MOCK_ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
}

function loadStoredResets(): StoredResets {
  const raw = getSessionStorageItem(MOCK_RESETS_STORAGE_KEY);
  if (!raw) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    const result = storedResetsSchema.safeParse(parsed);
    return result.success ? result.data : {};
  } catch {
    return {};
  }
}

function persistResets(resets: StoredResets): void {
  setSessionStorageItem(MOCK_RESETS_STORAGE_KEY, JSON.stringify(resets));
}

function isSimulatedExpiredCode(code: string): boolean {
  return code === EXPIRED_CODE_PREFIX || code.startsWith(`${EXPIRED_CODE_PREFIX}-`);
}

/**
 * Deterministic in-browser mock AuthService backed by sessionStorage for Playwright E2E
 * and explicit local UI testing when VITE_BACKEND=local and VITE_AUTH_MODE=mock.
 */
export class MockAuthService implements AuthService {
  public readonly isEnabled = true;
  public readonly isMock = true;

  private currentUser: AuthUser | null;
  private memoryAccounts: StoredAccounts;
  private memoryResets: StoredResets;
  private readonly listeners = new Set<AuthStateListener>();

  public constructor() {
    this.currentUser = loadStoredUser();
    this.memoryAccounts = loadStoredAccounts();
    this.memoryResets = loadStoredResets();
  }

  public subscribe(listener: AuthStateListener): () => void {
    this.listeners.add(listener);
    listener(this.currentUser);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getCurrentUser(): AuthUser | null {
    return this.currentUser;
  }

  public signInWithEmail(email: string, password: string): Promise<AuthResult<AuthUser>> {
    const normalized = normalizeEmail(email);
    if (!isValidEmailFormat(normalized)) {
      return Promise.resolve({ ok: false, code: 'invalid-email' });
    }

    const accounts = this.readAccounts();
    const record = accounts[normalized];
    if (record?.password !== password) {
      return Promise.resolve({ ok: false, code: 'invalid-credentials' });
    }

    const user: AuthUser = {
      uid: record.uid,
      email: normalized,
      displayName: null,
    };
    this.setUser(user);
    return Promise.resolve({ ok: true, value: user });
  }

  public registerWithEmail(email: string, password: string): Promise<AuthResult<AuthUser>> {
    const normalized = normalizeEmail(email);
    if (!isValidEmailFormat(normalized)) {
      return Promise.resolve({ ok: false, code: 'invalid-email' });
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      return Promise.resolve({ ok: false, code: 'weak-password' });
    }

    const accounts = this.readAccounts();
    if (accounts[normalized]) {
      return Promise.resolve({ ok: false, code: 'email-already-in-use' });
    }

    const uid = `mock-email-${normalized}`;
    this.writeAccounts({
      ...accounts,
      [normalized]: { uid, password },
    });

    const user: AuthUser = {
      uid,
      email: normalized,
      displayName: null,
    };
    this.setUser(user);
    return Promise.resolve({ ok: true, value: user });
  }

  public sendPasswordReset(email: string): Promise<AuthResult> {
    const normalized = normalizeEmail(email);
    if (!isValidEmailFormat(normalized)) {
      return Promise.resolve({ ok: false, code: 'invalid-email' });
    }

    const accounts = this.readAccounts();
    if (accounts[normalized]) {
      const resets = this.readResets();
      const code = createMockResetCode(normalized);
      this.writeResets({
        ...resets,
        [code]: { email: normalized },
      });
    }

    return Promise.resolve({ ok: true, value: undefined });
  }

  public verifyPasswordResetCode(oobCode: string): Promise<AuthResult<string>> {
    const trimmed = oobCode.trim();
    if (trimmed.length === 0) {
      return Promise.resolve({ ok: false, code: 'invalid-action-code' });
    }
    if (isSimulatedExpiredCode(trimmed)) {
      return Promise.resolve({ ok: false, code: 'expired-action-code' });
    }

    const resets = this.readResets();
    const record = resets[trimmed];
    const accounts = this.readAccounts();
    if (!record || !accounts[record.email]) {
      return Promise.resolve({ ok: false, code: 'invalid-action-code' });
    }

    return Promise.resolve({ ok: true, value: record.email });
  }

  public confirmPasswordReset(oobCode: string, newPassword: string): Promise<AuthResult> {
    const trimmed = oobCode.trim();
    if (trimmed.length === 0) {
      return Promise.resolve({ ok: false, code: 'invalid-action-code' });
    }
    if (isSimulatedExpiredCode(trimmed)) {
      return Promise.resolve({ ok: false, code: 'expired-action-code' });
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      return Promise.resolve({ ok: false, code: 'weak-password' });
    }

    const resets = this.readResets();
    const record = resets[trimmed];
    const accounts = this.readAccounts();
    const account = record ? accounts[record.email] : undefined;
    if (!record || !account) {
      return Promise.resolve({ ok: false, code: 'invalid-action-code' });
    }

    this.writeAccounts({
      ...accounts,
      [record.email]: { uid: account.uid, password: newPassword },
    });

    const remainingResets = Object.entries(resets).filter(([code]) => code !== trimmed);
    this.writeResets(Object.fromEntries(remainingResets));
    return Promise.resolve({ ok: true, value: undefined });
  }

  public reauthenticateWithPassword(currentPassword: string): Promise<AuthResult> {
    const email = this.currentUser?.email;
    if (!email) {
      return Promise.resolve({ ok: false, code: 'requires-recent-login' });
    }

    const accounts = this.readAccounts();
    const record = accounts[email];
    if (record?.password !== currentPassword) {
      return Promise.resolve({ ok: false, code: 'invalid-credentials' });
    }

    return Promise.resolve({ ok: true, value: undefined });
  }

  public async changePassword(currentPassword: string, newPassword: string): Promise<AuthResult> {
    const reauth = await this.reauthenticateWithPassword(currentPassword);
    if (!reauth.ok) {
      return reauth;
    }

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      return { ok: false, code: 'weak-password' };
    }

    const email = this.currentUser?.email;
    if (!email) {
      return { ok: false, code: 'requires-recent-login' };
    }

    const accounts = this.readAccounts();
    const account = accounts[email];
    if (!account) {
      return { ok: false, code: 'requires-recent-login' };
    }

    this.writeAccounts({
      ...accounts,
      [email]: { uid: account.uid, password: newPassword },
    });
    return { ok: true, value: undefined };
  }

  public signOut(): Promise<AuthResult> {
    this.setUser(null);
    return Promise.resolve({ ok: true, value: undefined });
  }

  public deleteAccount(): Promise<AuthResult> {
    const user = this.currentUser;
    if (!user?.email) {
      return Promise.resolve({ ok: false, code: 'requires-recent-login' });
    }

    const accounts = this.readAccounts();
    const remainingEntries = Object.entries(accounts).filter(([email]) => email !== user.email);
    this.writeAccounts(Object.fromEntries(remainingEntries));

    const resets = this.readResets();
    const remainingResets = Object.entries(resets).filter(
      ([, entry]) => entry.email !== user.email,
    );
    this.writeResets(Object.fromEntries(remainingResets));

    this.setUser(null);
    return Promise.resolve({ ok: true, value: undefined });
  }

  private readAccounts(): StoredAccounts {
    const fromStorage = loadStoredAccounts();
    return Object.keys(fromStorage).length > 0 ? fromStorage : this.memoryAccounts;
  }

  private writeAccounts(accounts: StoredAccounts): void {
    this.memoryAccounts = accounts;
    persistAccounts(accounts);
  }

  private readResets(): StoredResets {
    const fromStorage = loadStoredResets();
    return Object.keys(fromStorage).length > 0 ? fromStorage : this.memoryResets;
  }

  private writeResets(resets: StoredResets): void {
    this.memoryResets = resets;
    persistResets(resets);
  }

  private setUser(next: AuthUser | null): void {
    this.currentUser = next;
    persistUser(next);
    for (const listener of this.listeners) {
      listener(next);
    }
  }
}
