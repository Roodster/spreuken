import { useState, type ReactElement } from 'react';
import { Button } from '@/components/ui/Button';
import { StatusMessage } from '@/components/ui/StatusMessage';
import {
  validateNewPasswordInput,
  type AuthErrorCode,
  type AuthResult,
  type ConfirmPasswordValidationError,
  type RegisterPasswordValidationError,
} from '@/domain/auth';
import { nl } from '@/i18n/nl';
import { PasswordField } from './PasswordField';

export interface NewPasswordFormProps {
  readonly email: string;
  readonly onSubmitPassword: (newPassword: string) => Promise<AuthResult>;
  readonly onInvalidCode: (code: 'expired-action-code' | 'invalid-action-code') => void;
  readonly onCompleted: () => void;
}

function mapPasswordError(error: RegisterPasswordValidationError | undefined): string | undefined {
  switch (error) {
    case 'required':
      return nl.auth.validation.passwordRequired;
    case 'too-short':
      return nl.auth.validation.passwordTooShort;
    case undefined:
      return undefined;
  }
}

function mapConfirmError(error: ConfirmPasswordValidationError | undefined): string | undefined {
  switch (error) {
    case 'required':
      return nl.auth.validation.confirmPasswordRequired;
    case 'mismatch':
      return nl.auth.validation.passwordMismatch;
    case undefined:
      return undefined;
  }
}

export function NewPasswordForm({
  email,
  onSubmitPassword,
  onInvalidCode,
  onCompleted,
}: NewPasswordFormProps): ReactElement {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<RegisterPasswordValidationError | undefined>(
    undefined,
  );
  const [confirmError, setConfirmError] = useState<ConfirmPasswordValidationError | undefined>(
    undefined,
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<AuthErrorCode | null>(null);

  const handleSubmit = async (): Promise<void> => {
    const validation = validateNewPasswordInput(newPassword, confirmPassword);
    setPasswordError(validation.passwordError);
    setConfirmError(validation.confirmPasswordError);
    setSubmitError(null);

    if (validation.passwordError !== undefined || validation.confirmPasswordError !== undefined) {
      return;
    }

    setSubmitting(true);
    const result = await onSubmitPassword(newPassword);
    setSubmitting(false);

    if (result.ok) {
      setNewPassword('');
      setConfirmPassword('');
      onCompleted();
      return;
    }

    if (result.code === 'expired-action-code' || result.code === 'invalid-action-code') {
      onInvalidCode(result.code);
      return;
    }

    setSubmitError(result.code);
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void handleSubmit();
      }}
    >
      <p className="t-ui text-text-muted">{nl.auth.actionForEmail(email)}</p>
      {submitError ? <StatusMessage tone="error" message={nl.auth.errors[submitError]} /> : null}
      <PasswordField
        label={nl.auth.newPasswordLabel}
        autoComplete="new-password"
        hint={nl.auth.passwordHint}
        value={newPassword}
        disabled={submitting}
        error={mapPasswordError(passwordError)}
        onChange={(value) => {
          setNewPassword(value);
          if (passwordError !== undefined) {
            setPasswordError(undefined);
          }
          if (confirmError !== undefined) {
            setConfirmError(undefined);
          }
        }}
      />
      <PasswordField
        label={nl.auth.confirmNewPasswordLabel}
        autoComplete="new-password"
        value={confirmPassword}
        disabled={submitting}
        error={mapConfirmError(confirmError)}
        onChange={(value) => {
          setConfirmPassword(value);
          if (confirmError !== undefined) {
            setConfirmError(undefined);
          }
        }}
      />
      <Button type="submit" variant="primary" fullWidth loading={submitting}>
        {nl.auth.actionSubmit}
      </Button>
    </form>
  );
}
