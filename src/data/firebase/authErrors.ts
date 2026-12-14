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
  'auth/network-request-failed': 'network-error',
  'auth/timeout': 'network-error',
  'auth/requires-recent-login': 'requires-recent-login',
  'auth/operation-not-allowed': 'operation-not-allowed',
  'auth/unauthorized-domain': 'unauthorized-domain',
  'auth/unauthorized-continue-uri': 'unauthorized-domain',
  'auth/invalid-continue-uri': 'unauthorized-domain',
  'auth/invalid-api-key': 'configuration-error',
  'auth/app-not-authorized': 'configuration-error',
  'auth/configuration-not-found': 'configuration-error',
  'auth/auth-domain-config-required': 'configuration-error',
  'auth/invalid-app-id': 'configuration-error',
  'auth/user-disabled': 'user-disabled',
  'auth/expired-action-code': 'expired-action-code',
  'auth/invalid-action-code': 'invalid-action-code',
  'auth/user-token-expired': 'session-expired',
  'auth/invalid-user-token': 'session-expired',
};

function extractErrorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return null;
  }
  const { code } = error as { readonly code: unknown };
  return typeof code === 'string' ? code : null;
}

/**
 * Checks whether an unknown Firebase error carries the specified Firebase Auth error code.
 */
export function isFirebaseErrorCode(error: unknown, targetCode: string): boolean {
  return extractErrorCode(error) === targetCode;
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
