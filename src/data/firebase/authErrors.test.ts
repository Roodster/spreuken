import { afterEach, describe, expect, it, vi } from 'vitest';
import { logger } from '@/lib/logger';
import { isFirebaseErrorCode, mapFirebaseAuthError } from './authErrors';

describe('mapFirebaseAuthError', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const knownCases = [
    ['auth/invalid-credential', 'invalid-credentials'],
    ['auth/invalid-login-credentials', 'invalid-credentials'],
    ['auth/wrong-password', 'invalid-credentials'],
    ['auth/user-not-found', 'invalid-credentials'],
    ['auth/email-already-in-use', 'email-already-in-use'],
    ['auth/weak-password', 'weak-password'],
    ['auth/invalid-email', 'invalid-email'],
    ['auth/too-many-requests', 'too-many-requests'],
    ['auth/network-request-failed', 'network-error'],
    ['auth/timeout', 'network-error'],
    ['auth/requires-recent-login', 'requires-recent-login'],
    ['auth/operation-not-allowed', 'operation-not-allowed'],
    ['auth/unauthorized-domain', 'unauthorized-domain'],
    ['auth/unauthorized-continue-uri', 'unauthorized-domain'],
    ['auth/invalid-continue-uri', 'unauthorized-domain'],
    ['auth/invalid-api-key', 'configuration-error'],
    ['auth/app-not-authorized', 'configuration-error'],
    ['auth/configuration-not-found', 'configuration-error'],
    ['auth/auth-domain-config-required', 'configuration-error'],
    ['auth/invalid-app-id', 'configuration-error'],
    ['auth/user-disabled', 'user-disabled'],
    ['auth/expired-action-code', 'expired-action-code'],
    ['auth/invalid-action-code', 'invalid-action-code'],
    ['auth/user-token-expired', 'session-expired'],
    ['auth/invalid-user-token', 'session-expired'],
  ] as const;

  it.each(knownCases)('maps %s to %s without logging an unexpected error', (rawCode, expected) => {
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => undefined);

    expect(mapFirebaseAuthError({ code: rawCode, message: 'Firebase error' })).toBe(expected);
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('maps unknown Firebase codes and non-object errors to unknown and logs them', () => {
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => undefined);

    expect(mapFirebaseAuthError({ code: 'auth/internal-error' })).toBe('unknown');
    expect(mapFirebaseAuthError(new Error('Boom'))).toBe('unknown');
    expect(mapFirebaseAuthError('raw string error')).toBe('unknown');
    expect(mapFirebaseAuthError(null)).toBe('unknown');
    expect(mapFirebaseAuthError({ code: 42 })).toBe('unknown');
    expect(errorSpy).toHaveBeenCalledTimes(5);
  });
});

describe('isFirebaseErrorCode', () => {
  it('matches exact Firebase error codes safely', () => {
    expect(isFirebaseErrorCode({ code: 'auth/user-not-found' }, 'auth/user-not-found')).toBe(true);
    expect(isFirebaseErrorCode({ code: 'auth/wrong-password' }, 'auth/user-not-found')).toBe(false);
    expect(isFirebaseErrorCode(null, 'auth/user-not-found')).toBe(false);
    expect(isFirebaseErrorCode('auth/user-not-found', 'auth/user-not-found')).toBe(false);
  });
});
