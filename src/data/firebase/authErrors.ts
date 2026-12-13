import type { AuthErrorCode } from '@/domain/auth';
import { logger } from '@/lib/logger';

const FIREBASE_ERROR_CODE_MAP: Readonly<Record<string, AuthErrorCode>> = {
  'auth/invalid-credential': 'invalid-credentials',
  'auth/invalid-login-credentials': 'invalid-credentials',
  'auth/wrong-password': 'invalid-credentials',
  'auth/user-not-found': 'invalid-credentials',
  'auth/email-already-in-use': 'email-already-in-use',
  'auth/weak-password': 'weak-password',
  'auth/invalid-email': 'invalid-email',
  'auth/too-many-requests': 'too-many-requests',
  'auth/popup-closed-by-user': 'popup-closed',
  'auth/cancelled-popup-request': 'popup-closed',
  'auth/popup-blocked': 'popup-blocked',
  'auth/network-request-failed': 'network-error',
  'auth/requires-recent-login': 'requires-recent-login',
};

function extractErrorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return null;
  }
  const { code } = error as { readonly code: unknown };
  return typeof code === 'string' ? code : null;
}

/**
 * Maps a raw Firebase Auth error into a typed domain AuthErrorCode.
 * Logs unexpected errors via the shared logger without leaking raw codes to the UI.
 */
export function mapFirebaseAuthError(error: unknown): AuthErrorCode {
  const code = extractErrorCode(error);
  if (code !== null) {
    const mapped = FIREBASE_ERROR_CODE_MAP[code];
    if (mapped !== undefined) {
      return mapped;
    }
  }

  logger.error('Unexpected Firebase Auth error', error);
  return 'unknown';
}
