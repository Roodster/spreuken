export interface AuthUser {
  readonly uid: string;
  readonly email: string | null;
  readonly displayName: string | null;
}

export type AuthErrorCode =
  | 'invalid-credentials'
  | 'email-already-in-use'
  | 'weak-password'
  | 'invalid-email'
  | 'too-many-requests'
  | 'network-error'
  | 'requires-recent-login'
  | 'operation-not-allowed'
  | 'unauthorized-domain'
  | 'configuration-error'
  | 'user-disabled'
  | 'expired-action-code'
  | 'invalid-action-code'
  | 'session-expired'
  | 'auth-disabled'
  | 'unknown';

export type AuthResult<T = void> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly code: AuthErrorCode };

export const MIN_PASSWORD_LENGTH = 8;

const EMAIL_FORMAT_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FALLBACK_USER_LABEL = 'Account';
const ACTION_MODE_PARAM = 'mode';
const ACTION_OOB_CODE_PARAM = 'oobCode';
const RESET_PASSWORD_ACTION_MODE = 'resetPassword';

export type EmailValidationError = 'required' | 'invalid';
export type SignInPasswordValidationError = 'required';
export type RegisterPasswordValidationError = 'required' | 'too-short';
export type ConfirmPasswordValidationError = 'required' | 'mismatch';

export interface SignInValidationResult {
  readonly emailError?: EmailValidationError;
  readonly passwordError?: SignInPasswordValidationError;
}

export interface RegisterValidationResult {
  readonly emailError?: EmailValidationError;
  readonly passwordError?: RegisterPasswordValidationError;
  readonly confirmPasswordError?: ConfirmPasswordValidationError;
}

export interface NewPasswordValidationResult {
  readonly passwordError?: RegisterPasswordValidationError;
  readonly confirmPasswordError?: ConfirmPasswordValidationError;
}

export interface ChangePasswordValidationResult {
  readonly currentPasswordError?: SignInPasswordValidationError;
  readonly newPasswordError?: RegisterPasswordValidationError;
  readonly confirmPasswordError?: ConfirmPasswordValidationError;
}

export type AccountActionParams =
  { readonly kind: 'reset-password'; readonly oobCode: string } | { readonly kind: 'invalid' };

function validateNewPasswordValue(password: string): RegisterPasswordValidationError | undefined {
  if (password.length === 0) {
    return 'required';
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return 'too-short';
  }
  return undefined;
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
 * Validates a confirmation password field against the primary password value.
 */
export function validateConfirmPassword(
  password: string,
  confirmPassword: string,
): ConfirmPasswordValidationError | undefined {
  if (confirmPassword.length === 0) {
    return 'required';
  }
  if (confirmPassword !== password) {
    return 'mismatch';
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
 * Validates email, password, and password confirmation fields for creating a new account.
 */
export function validateRegisterInput(
  email: string,
  password: string,
  confirmPassword: string,
): RegisterValidationResult {
  const emailError = validateEmailInput(email);
  const passwordError = validateNewPasswordValue(password);
  const confirmPasswordError = validateConfirmPassword(password, confirmPassword);

  return {
    ...(emailError !== undefined ? { emailError } : {}),
    ...(passwordError !== undefined ? { passwordError } : {}),
    ...(confirmPasswordError !== undefined ? { confirmPasswordError } : {}),
  };
}

/**
 * Validates a new password and its confirmation for password recovery completion.
 */
export function validateNewPasswordInput(
  newPassword: string,
  confirmPassword: string,
): NewPasswordValidationResult {
  const passwordError = validateNewPasswordValue(newPassword);
  const confirmPasswordError = validateConfirmPassword(newPassword, confirmPassword);

  return {
    ...(passwordError !== undefined ? { passwordError } : {}),
    ...(confirmPasswordError !== undefined ? { confirmPasswordError } : {}),
  };
}

/**
 * Validates current password, new password, and confirmation for in-settings password changes.
 */
export function validateChangePasswordInput(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string,
): ChangePasswordValidationResult {
  const currentPasswordError: SignInPasswordValidationError | undefined =
    currentPassword.length === 0 ? 'required' : undefined;
  const newPasswordError = validateNewPasswordValue(newPassword);
  const confirmPasswordError = validateConfirmPassword(newPassword, confirmPassword);

  return {
    ...(currentPasswordError !== undefined ? { currentPasswordError } : {}),
    ...(newPasswordError !== undefined ? { newPasswordError } : {}),
    ...(confirmPasswordError !== undefined ? { confirmPasswordError } : {}),
  };
}

/**
 * Parses Firebase email-action query parameters into a typed discriminated union.
 */
export function parseAccountActionParams(search: string): AccountActionParams {
  const params = new URLSearchParams(search);
  const mode = params.get(ACTION_MODE_PARAM);
  const oobCode = params.get(ACTION_OOB_CODE_PARAM)?.trim() ?? '';

  if (mode === RESET_PASSWORD_ACTION_MODE && oobCode.length > 0) {
    return { kind: 'reset-password', oobCode };
  }

  return { kind: 'invalid' };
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
