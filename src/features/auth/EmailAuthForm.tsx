import { useState, type ReactElement } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { TextField } from '@/components/ui/TextField';
import {
  validateRegisterInput,
  validateSignInInput,
  type EmailValidationError,
  type RegisterPasswordValidationError,
} from '@/domain/auth';
import { nl } from '@/i18n/nl';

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

export function EmailAuthForm({
  mode,
  email,
  onEmailChange,
  busy,
  submitting,
  onSubmit,
}: EmailAuthFormProps): ReactElement {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<EmailValidationError | undefined>(undefined);
  const [passwordError, setPasswordError] = useState<RegisterPasswordValidationError | undefined>(
    undefined,
  );

  const handleSubmit = async (): Promise<void> => {
    const validation =
      mode === 'sign-in'
        ? validateSignInInput(email, password)
        : validateRegisterInput(email, password);

    setEmailError(validation.emailError);
    setPasswordError(validation.passwordError);

    if (validation.emailError !== undefined || validation.passwordError !== undefined) {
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

      <TextField
        label={nl.auth.passwordLabel}
        type={showPassword ? 'text' : 'password'}
        autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
        hint={mode === 'register' ? nl.auth.passwordHint : undefined}
        value={password}
        disabled={busy}
        error={mapPasswordError(passwordError)}
        onChange={(event) => {
          setPassword(event.target.value);
          if (passwordError !== undefined) {
            setPasswordError(undefined);
          }
        }}
        endAdornment={
          <IconButton
            label={showPassword ? nl.auth.hidePassword : nl.auth.showPassword}
            variant="ghost"
            aria-pressed={showPassword}
            disabled={busy}
            onClick={() => setShowPassword((prev) => !prev)}
          >
            {showPassword ? (
              <EyeOff size={18} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Eye size={18} strokeWidth={1.75} aria-hidden="true" />
            )}
          </IconButton>
        }
      />

      <Button type="submit" variant="primary" fullWidth loading={submitting} disabled={busy}>
        {mode === 'sign-in' ? nl.auth.submitSignIn : nl.auth.submitRegister}
      </Button>
    </form>
  );
}
