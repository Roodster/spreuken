import { z } from 'zod';
import type { AuthService, AuthStateListener } from '@/data/ports';
import {
  AUTH_PROVIDERS,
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

const authUserSchema = z.object({
  uid: z.string().min(1),
  email: z.string().nullable(),
  displayName: z.string().nullable(),
  providerId: z.enum(AUTH_PROVIDERS),
});

const storedAccountsSchema = z.record(
  z.string(),
  z.object({
    uid: z.string().min(1),
    password: z.string(),
  }),
);

type StoredAccounts = Record<string, { readonly uid: string; readonly password: string }>;

const MOCK_GOOGLE_USER: AuthUser = {
  uid: 'mock-google-user',
  email: 'gebruiker@voorbeeld.nl',
  displayName: 'Testgebruiker',
  providerId: 'google',
};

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

/**
 * Deterministic in-browser mock AuthService backed by sessionStorage for Playwright E2E
 * and local UI testing when VITE_BACKEND=local and VITE_AUTH_MODE=mock.
 */
export class MockAuthService implements AuthService {
  public readonly isEnabled = true;

  private currentUser: AuthUser | null;
  private memoryAccounts: StoredAccounts;
  private readonly listeners = new Set<AuthStateListener>();

  public constructor() {
    this.currentUser = loadStoredUser();
    this.memoryAccounts = loadStoredAccounts();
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

  public signInWithGoogle(): Promise<AuthResult<AuthUser>> {
    this.setUser(MOCK_GOOGLE_USER);
    return Promise.resolve({ ok: true, value: MOCK_GOOGLE_USER });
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
      providerId: 'password',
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
    const updatedAccounts: StoredAccounts = {
      ...accounts,
      [normalized]: { uid, password },
    };
    this.writeAccounts(updatedAccounts);

    const user: AuthUser = {
      uid,
      email: normalized,
      displayName: null,
      providerId: 'password',
    };
    this.setUser(user);
    return Promise.resolve({ ok: true, value: user });
  }

  public sendPasswordReset(email: string): Promise<AuthResult> {
    const normalized = normalizeEmail(email);
    if (!isValidEmailFormat(normalized)) {
      return Promise.resolve({ ok: false, code: 'invalid-email' });
    }
    return Promise.resolve({ ok: true, value: undefined });
  }

  public signOut(): Promise<AuthResult> {
    this.setUser(null);
    return Promise.resolve({ ok: true, value: undefined });
  }

  public deleteAccount(): Promise<AuthResult> {
    const user = this.currentUser;
    if (user?.providerId === 'password' && user.email) {
      const accounts = this.readAccounts();
      const remainingEntries = Object.entries(accounts).filter(([email]) => email !== user.email);
      this.writeAccounts(Object.fromEntries(remainingEntries));
    }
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

  private setUser(next: AuthUser | null): void {
    this.currentUser = next;
    persistUser(next);
    for (const listener of this.listeners) {
      listener(next);
    }
  }
}
