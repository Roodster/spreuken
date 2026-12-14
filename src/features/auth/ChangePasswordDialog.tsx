import { useState, type ReactElement } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { StatusMessage } from '@/components/ui/StatusMessage';
import {
  validateChangePasswordInput,
  type AuthErrorCode,
  type ConfirmPasswordValidationError,
  type RegisterPasswordValidationError,
  type SignInPasswordValidationError,
} from '@/domain/auth';
import { useToast } from '@/features/toast/useToast';
import { nl } from '@/i18n/nl';
import { PasswordField } from './PasswordField';
import { useAuth } from './useAuth';

export interface ChangePasswordDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

function mapCurrentError(error: SignInPasswordValidationError | undefined): string | undefined {
  return error === 'required' ? nl.auth.validation.currentPasswordRequired : undefined;
}

function mapNewPasswordError(
  error: RegisterPasswordValidationError | undefined,
): string | undefined {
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

export function ChangePasswordDialog({ open, onClose }: ChangePasswordDialogProps): ReactElement {
  const { changePassword } = useAuth();
  const { showToast } = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [currentError, setCurrentError] = useState<SignInPasswordValidationError | undefined>(
    undefined,
  );
  const [newError, setNewError] = useState<RegisterPasswordValidationError | undefined>(undefined);
  const [confirmError, setConfirmError] = useState<ConfirmPasswordValidationError | undefined>(
    undefined,
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorCode, setErrorCode] = useState<AuthErrorCode | null>(null);

  const resetFields = (): void => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setCurrentError(undefined);
    setNewError(undefined);
    setConfirmError(undefined);
    setErrorCode(null);
  };

  const handleClose = (): void => {
    if (submitting) {
      return;
    }
    resetFields();
    onClose();
  };

  const handleSubmit = async (): Promise<void> => {
    const validation = validateChangePasswordInput(currentPassword, newPassword, confirmPassword);
    setCurrentError(validation.currentPasswordError);
    setNewError(validation.newPasswordError);
    setConfirmError(validation.confirmPasswordError);
    setErrorCode(null);

    if (
      validation.currentPasswordError !== undefined ||
      validation.newPasswordError !== undefined ||
      validation.confirmPasswordError !== undefined
    ) {
      return;
    }

    setSubmitting(true);
    const result = await changePassword(currentPassword, newPassword);
    setSubmitting(false);

    if (result.ok) {
      resetFields();
      onClose();
      showToast(nl.auth.passwordChangedToast, 'success');
      return;
    }

    setErrorCode(result.code);
  };

  return (
    <Dialog open={open} onClose={handleClose} title={nl.auth.changePasswordTitle}>
      {open ? (
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void handleSubmit();
          }}
        >
          {errorCode ? <StatusMessage tone="error" message={nl.auth.errors[errorCode]} /> : null}

          <PasswordField
            label={nl.auth.currentPasswordLabel}
            autoComplete="current-password"
            value={currentPassword}
            disabled={submitting}
            error={mapCurrentError(currentError)}
            onChange={(value) => {
              setCurrentPassword(value);
              if (currentError !== undefined) {
                setCurrentError(undefined);
              }
            }}
          />

          <PasswordField
            label={nl.auth.newPasswordLabel}
            autoComplete="new-password"
            hint={nl.auth.passwordHint}
            value={newPassword}
            disabled={submitting}
            error={mapNewPasswordError(newError)}
            onChange={(value) => {
              setNewPassword(value);
              if (newError !== undefined) {
                setNewError(undefined);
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

          <div className="mt-2 flex justify-end gap-2">
            <Button variant="secondary" disabled={submitting} onClick={handleClose}>
              {nl.common.cancel}
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              {nl.auth.changePasswordSubmit}
            </Button>
          </div>
        </form>
      ) : null}
    </Dialog>
  );
}
