export const AUTH_PROVIDERS = ['google', 'password'] as const;
export type AuthProviderId = (typeof AUTH_PROVIDERS)[number];

export interface AuthUser {
  readonly uid: string;
  readonly email: string | null;
  readonly displayName: string | null;
  readonly providerId: AuthProviderId;
}

export type AuthErrorCode =
  | 'invalid-credentials'
  | 'email-already-in-use'
  | 'weak-password'
  | 'invalid-email'
  | 'too-many-requests'
  | 'popup-closed'
  | 'popup-blocked'
  | 'network-error'
  | 'requires-recent-login'
  | 'auth-disabled'
  | 'unknown';

export type AuthResult<T = void> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly code: AuthErrorCode };

export const MIN_PASSWORD_LENGTH = 8;

const EMAIL_FORMAT_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FALLBACK_USER_LABEL = 'Account';

export type EmailValidationError = 'required' | 'invalid';
export type SignInPasswordValidationError = 'required';
export type RegisterPasswordValidationError = 'required' | 'too-short';

export interface SignInValidationResult {
  readonly emailError?: EmailValidationError;
  readonly passwordError?: SignInPasswordValidationError;
}

export interface RegisterValidationResult {
  readonly emailError?: EmailValidationError;
  readonly passwordError?: RegisterPasswordValidationError;
}

/**
 * Normalizes a user-entered email address by trimming surrounding whitespace and lowercasing.
 */
export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

/**
 * Checks whether an email address matches a pragmatic, backtracking-safe email format.
 */
export function isValidEmailFormat(email: string): boolean {
  return EMAIL_FORMAT_REGEX.test(email);
}

/**
 * Validates an email input field for presence and format after normalization.
 */
export function validateEmailInput(email: string): EmailValidationError | undefined {
  const normalized = normalizeEmail(email);
  if (normalized.length === 0) {
    return 'required';
  }
  if (!isValidEmailFormat(normalized)) {
    return 'invalid';
  }
  return undefined;
}

/**
 * Validates email and password fields for signing in with an existing account.
 */
export function validateSignInInput(email: string, password: string): SignInValidationResult {
  const emailError = validateEmailInput(email);
  const passwordError: SignInPasswordValidationError | undefined =
    password.length === 0 ? 'required' : undefined;

  return {
    ...(emailError !== undefined ? { emailError } : {}),
    ...(passwordError !== undefined ? { passwordError } : {}),
  };
}

/**
 * Validates email and password fields for creating a new account.
 */
export function validateRegisterInput(email: string, password: string): RegisterValidationResult {
  const emailError = validateEmailInput(email);
  let passwordError: RegisterPasswordValidationError | undefined;

  if (password.length === 0) {
    passwordError = 'required';
  } else if (password.length < MIN_PASSWORD_LENGTH) {
    passwordError = 'too-short';
  }

  return {
    ...(emailError !== undefined ? { emailError } : {}),
    ...(passwordError !== undefined ? { passwordError } : {}),
  };
}

/**
 * Derives a displayable user label from displayName, falling back to email or a generic label.
 */
export function getUserLabel(user: AuthUser): string {
  const trimmedName = user.displayName?.trim() ?? '';
  if (trimmedName.length > 0) {
    return trimmedName;
  }

  const trimmedEmail = user.email?.trim() ?? '';
  if (trimmedEmail.length > 0) {
    return trimmedEmail;
  }

  return FALLBACK_USER_LABEL;
}
