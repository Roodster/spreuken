import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FirebaseConfig } from './firebaseApp';

const mockGetApps = vi.fn<() => unknown[]>();
const mockGetApp = vi.fn<() => unknown>();
const mockInitializeApp = vi.fn<(cfg: unknown) => unknown>();

const mockGetAuth = vi.fn<(app: unknown) => unknown>();
const mockConnectAuthEmulator = vi.fn<(...args: unknown[]) => unknown>();
const mockOnAuthStateChanged = vi.fn<(auth: unknown, cb: (user: null) => void) => () => void>();
const mockSignInWithEmailAndPassword = vi.fn<(...args: unknown[]) => unknown>();
const mockCreateUserWithEmailAndPassword = vi.fn<(...args: unknown[]) => unknown>();
const mockSendPasswordResetEmail = vi.fn<(...args: unknown[]) => unknown>();
const mockVerifyPasswordResetCode = vi.fn<(...args: unknown[]) => unknown>();
const mockConfirmPasswordReset = vi.fn<(...args: unknown[]) => unknown>();
const mockReauthenticateWithCredential = vi.fn<(...args: unknown[]) => unknown>();
const mockUpdatePassword = vi.fn<(...args: unknown[]) => unknown>();
const mockSignOut = vi.fn<(...args: unknown[]) => unknown>();
const mockDeleteUser = vi.fn<(...args: unknown[]) => unknown>();
const mockEmailCredential = vi.fn<(email: string, password: string) => unknown>();

vi.mock('firebase/app', () => ({
  getApps: () => mockGetApps(),
  getApp: () => mockGetApp(),
  initializeApp: (cfg: unknown) => mockInitializeApp(cfg),
}));

vi.mock('firebase/auth', () => ({
  getAuth: (app: unknown) => mockGetAuth(app),
  connectAuthEmulator: (...args: unknown[]) => mockConnectAuthEmulator(...args),
  onAuthStateChanged: (auth: unknown, cb: (user: null) => void) => mockOnAuthStateChanged(auth, cb),
  signInWithEmailAndPassword: (...args: unknown[]) => mockSignInWithEmailAndPassword(...args),
  createUserWithEmailAndPassword: (...args: unknown[]) =>
    mockCreateUserWithEmailAndPassword(...args),
  sendPasswordResetEmail: (...args: unknown[]) => mockSendPasswordResetEmail(...args),
  verifyPasswordResetCode: (...args: unknown[]) => mockVerifyPasswordResetCode(...args),
  confirmPasswordReset: (...args: unknown[]) => mockConfirmPasswordReset(...args),
  reauthenticateWithCredential: (...args: unknown[]) => mockReauthenticateWithCredential(...args),
  updatePassword: (...args: unknown[]) => mockUpdatePassword(...args),
  signOut: (...args: unknown[]) => mockSignOut(...args),
  deleteUser: (...args: unknown[]) => mockDeleteUser(...args),
  EmailAuthProvider: {
    credential: (email: string, password: string): unknown => mockEmailCredential(email, password),
  },
}));

const TEST_CONFIG: FirebaseConfig = {
  apiKey: 'test-api-key',
  authDomain: 'spreuken-test.firebaseapp.com',
  projectId: 'spreuken-test',
  appId: '1:123456:web:abcdef',
  useEmulator: false,
};

describe('FirebaseAuthService & firebaseApp', () => {
  let mockAuth: {
    languageCode: string | null;
    currentUser: { uid: string; email: string | null; displayName: string | null } | null;
  };

  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mockAuth = { languageCode: null, currentUser: null };
    mockGetApps.mockReturnValue([]);
    mockInitializeApp.mockReturnValue({ name: '[DEFAULT]' });
    mockGetAuth.mockReturnValue(mockAuth);
    mockOnAuthStateChanged.mockImplementation((_auth: unknown, cb: (user: null) => void) => {
      cb(null);
      return () => undefined;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sets auth.languageCode = nl and recovers when initial app initialization fails transiently', async () => {
    mockInitializeApp
      .mockImplementationOnce(() => {
        throw new Error('Transient startup failure');
      })
      .mockReturnValueOnce({ name: '[DEFAULT]' });

    const { getFirebaseAuth } = await import('./firebaseApp');

    await expect(getFirebaseAuth(TEST_CONFIG)).rejects.toThrow('Transient startup failure');

    const auth = await getFirebaseAuth(TEST_CONFIG);
    expect(auth).toBe(mockAuth);
    expect(mockAuth.languageCode).toBe('nl');
  });

  it('passes actionCodeSettings on sendPasswordReset and treats auth/user-not-found as neutral success', async () => {
    mockSendPasswordResetEmail
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce({ code: 'auth/user-not-found' })
      .mockRejectedValueOnce({ code: 'auth/too-many-requests' });

    const { FirebaseAuthService } = await import('./FirebaseAuthService');
    const service = new FirebaseAuthService(TEST_CONFIG);

    const okResult = await service.sendPasswordReset('  Sanne@Voorbeeld.NL ');
    expect(okResult).toEqual({ ok: true, value: undefined });
    expect(mockSendPasswordResetEmail).toHaveBeenNthCalledWith(1, mockAuth, 'sanne@voorbeeld.nl', {
      url: `${window.location.origin}/instellingen`,
    });

    const notFoundResult = await service.sendPasswordReset('onbekend@voorbeeld.nl');
    expect(notFoundResult).toEqual({ ok: true, value: undefined });

    const rateLimited = await service.sendPasswordReset('sanne@voorbeeld.nl');
    expect(rateLimited).toEqual({ ok: false, code: 'too-many-requests' });
  });

  it('delegates verifyPasswordResetCode, confirmPasswordReset, reauthenticate, changePassword, and deleteAccount', async () => {
    mockAuth.currentUser = { uid: 'uid-1', email: 'sanne@voorbeeld.nl', displayName: null };
    mockVerifyPasswordResetCode.mockResolvedValueOnce('sanne@voorbeeld.nl');
    mockConfirmPasswordReset.mockResolvedValueOnce(undefined);
    mockEmailCredential.mockReturnValue({ providerId: 'password' });
    mockReauthenticateWithCredential.mockResolvedValue(undefined);
    mockUpdatePassword.mockResolvedValueOnce(undefined);
    mockDeleteUser.mockResolvedValueOnce(undefined);

    const { FirebaseAuthService } = await import('./FirebaseAuthService');
    const service = new FirebaseAuthService(TEST_CONFIG);

    expect(await service.verifyPasswordResetCode('  code-123  ')).toEqual({
      ok: true,
      value: 'sanne@voorbeeld.nl',
    });
    expect(mockVerifyPasswordResetCode).toHaveBeenCalledWith(mockAuth, 'code-123');

    expect(await service.confirmPasswordReset(' code-123 ', 'nieuw1234')).toEqual({
      ok: true,
      value: undefined,
    });
    expect(mockConfirmPasswordReset).toHaveBeenCalledWith(mockAuth, 'code-123', 'nieuw1234');

    expect(await service.reauthenticateWithPassword('oud12345')).toEqual({
      ok: true,
      value: undefined,
    });
    expect(mockEmailCredential).toHaveBeenCalledWith('sanne@voorbeeld.nl', 'oud12345');
    expect(mockReauthenticateWithCredential).toHaveBeenCalledWith(mockAuth.currentUser, {
      providerId: 'password',
    });

    expect(await service.changePassword('oud12345', 'nieuw1234')).toEqual({
      ok: true,
      value: undefined,
    });
    expect(mockUpdatePassword).toHaveBeenCalledWith(mockAuth.currentUser, 'nieuw1234');

    expect(await service.deleteAccount()).toEqual({ ok: true, value: undefined });
    expect(mockDeleteUser).toHaveBeenCalledWith(mockAuth.currentUser);
  });

  it('notifies subscribers on sign-in and sign-out even after an initial listener startup failure', async () => {
    const firebaseUser = { uid: 'u-2', email: 'jan@voorbeeld.nl', displayName: null };
    mockGetAuth
      .mockImplementationOnce(() => {
        throw new Error('Chunk load failed');
      })
      .mockReturnValue(mockAuth);
    mockSignInWithEmailAndPassword.mockResolvedValueOnce({ user: firebaseUser });
    mockSignOut.mockResolvedValueOnce(undefined);

    const { logger } = await import('@/lib/logger');
    vi.spyOn(logger, 'error').mockImplementation(() => undefined);

    const { FirebaseAuthService } = await import('./FirebaseAuthService');
    const service = new FirebaseAuthService(TEST_CONFIG);
    const listener = vi.fn();

    const unsubscribe = service.subscribe(listener);
    await vi.waitFor(() => {
      expect(listener).toHaveBeenCalledWith(null);
    });

    const result = await service.signInWithEmail('jan@voorbeeld.nl', 'geheim123');
    expect(result).toEqual({
      ok: true,
      value: { uid: 'u-2', email: 'jan@voorbeeld.nl', displayName: null },
    });
    expect(listener).toHaveBeenCalledWith({
      uid: 'u-2',
      email: 'jan@voorbeeld.nl',
      displayName: null,
    });

    await service.signOut();
    expect(listener).toHaveBeenLastCalledWith(null);
    unsubscribe();
  });
});
