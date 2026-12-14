import { useState, type ReactElement } from 'react';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import {
  validateRegisterInput,
  validateSignInInput,
  type ConfirmPasswordValidationError,
  type EmailValidationError,
  type RegisterPasswordValidationError,
} from '@/domain/auth';
import { nl } from '@/i18n/nl';
import { PasswordField } from './PasswordField';

export type EmailAuthMode = 'sign-in' | 'register';

export interface EmailAuthFormProps {
  readonly mode: EmailAuthMode;
  readonly email: string;
  readonly onEmailChange: (value: string) => void;
  readonly busy: boolean;
  readonly submitting: boolean;
  readonly onSubmit: (email: string, password: string) => Promise<void>;
}

function mapEmailError(error: EmailValidationError | undefined): string | undefined {
  switch (error) {
    case 'required':
      return nl.auth.validation.emailRequired;
    case 'invalid':
      return nl.auth.validation.emailInvalid;
    case undefined:
      return undefined;
  }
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

function mapConfirmPasswordError(
  error: ConfirmPasswordValidationError | undefined,
): string | undefined {
  switch (error) {
    case 'required':
      return nl.auth.validation.confirmPasswordRequired;
    case 'mismatch':
      return nl.auth.validation.passwordMismatch;
    case undefined:
      return undefined;
  }
}

export function EmailAuthForm({
  mode,
  email,
  onEmailChange,
  busy,
  submitting,
  onSubmit,
}: EmailAuthFormProps): ReactElement {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [emailError, setEmailError] = useState<EmailValidationError | undefined>(undefined);
  const [passwordError, setPasswordError] = useState<RegisterPasswordValidationError | undefined>(
    undefined,
  );
  const [confirmPasswordError, setConfirmPasswordError] = useState<
    ConfirmPasswordValidationError | undefined
  >(undefined);

  const handleSubmit = async (): Promise<void> => {
    if (mode === 'sign-in') {
      const validation = validateSignInInput(email, password);
      setEmailError(validation.emailError);
      setPasswordError(validation.passwordError);
      setConfirmPasswordError(undefined);
      if (validation.emailError !== undefined || validation.passwordError !== undefined) {
        return;
      }
      await onSubmit(email, password);
      return;
    }

    const validation = validateRegisterInput(email, password, confirmPassword);
    setEmailError(validation.emailError);
    setPasswordError(validation.passwordError);
    setConfirmPasswordError(validation.confirmPasswordError);

    if (
      validation.emailError !== undefined ||
      validation.passwordError !== undefined ||
      validation.confirmPasswordError !== undefined
    ) {
      return;
    }

    await onSubmit(email, password);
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
      <TextField
        label={nl.auth.emailLabel}
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder={nl.auth.emailPlaceholder}
        value={email}
        disabled={busy}
        error={mapEmailError(emailError)}
        onChange={(event) => {
          onEmailChange(event.target.value);
          if (emailError !== undefined) {
            setEmailError(undefined);
          }
        }}
      />

      <PasswordField
        label={nl.auth.passwordLabel}
        autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
        hint={mode === 'register' ? nl.auth.passwordHint : undefined}
        value={password}
        disabled={busy}
        error={mapPasswordError(passwordError)}
        onChange={(value) => {
          setPassword(value);
          if (passwordError !== undefined) {
            setPasswordError(undefined);
          }
          if (confirmPasswordError !== undefined) {
            setConfirmPasswordError(undefined);
          }
        }}
      />

      {mode === 'register' ? (
        <PasswordField
          label={nl.auth.confirmPasswordLabel}
          autoComplete="new-password"
          value={confirmPassword}
          disabled={busy}
          error={mapConfirmPasswordError(confirmPasswordError)}
          onChange={(value) => {
            setConfirmPassword(value);
            if (confirmPasswordError !== undefined) {
              setConfirmPasswordError(undefined);
            }
          }}
        />
      ) : null}

      <Button type="submit" variant="primary" fullWidth loading={submitting} disabled={busy}>
        {mode === 'sign-in' ? nl.auth.submitSignIn : nl.auth.submitRegister}
      </Button>
    </form>
  );
}
