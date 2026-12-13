import { afterEach, describe, expect, it, vi } from 'vitest';
import { logger } from '@/lib/logger';
import { mapFirebaseAuthError } from './authErrors';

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
    ['auth/popup-closed-by-user', 'popup-closed'],
    ['auth/cancelled-popup-request', 'popup-closed'],
    ['auth/popup-blocked', 'popup-blocked'],
    ['auth/network-request-failed', 'network-error'],
    ['auth/requires-recent-login', 'requires-recent-login'],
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
