import { useState, type ReactElement } from 'react';
import { Button } from '@/components/ui/Button';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { TextField } from '@/components/ui/TextField';
import {
  validateEmailInput,
  type AuthErrorCode,
  type AuthResult,
  type EmailValidationError,
} from '@/domain/auth';
import { nl } from '@/i18n/nl';

export interface PasswordResetFormProps {
  readonly email: string;
  readonly onEmailChange: (value: string) => void;
  readonly onSendReset: (email: string) => Promise<AuthResult>;
  readonly onBackToSignIn: () => void;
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

export function PasswordResetForm({
  email,
  onEmailChange,
  onSendReset,
  onBackToSignIn,
}: PasswordResetFormProps): ReactElement {
  const [emailError, setEmailError] = useState<EmailValidationError | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorCode, setErrorCode] = useState<AuthErrorCode | null>(null);

  const handleSubmit = async (): Promise<void> => {
    const validationError = validateEmailInput(email);
    setEmailError(validationError);
    setErrorCode(null);

    if (validationError !== undefined) {
      return;
    }

    setSubmitting(true);
    const result = await onSendReset(email);
    setSubmitting(false);

    if (result.ok) {
      setSent(true);
      return;
    }

    setErrorCode(result.code);
  };

  return (
    <div className="flex flex-col gap-4">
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
          disabled={submitting}
          error={mapEmailError(emailError)}
          onChange={(event) => {
            onEmailChange(event.target.value);
            if (emailError !== undefined) {
              setEmailError(undefined);
            }
          }}
        />

        {errorCode ? <StatusMessage tone="error" message={nl.auth.errors[errorCode]} /> : null}
        {sent ? <StatusMessage tone="success" message={nl.auth.resetSent} /> : null}

        <Button type="submit" variant="primary" fullWidth loading={submitting}>
          {nl.auth.submitReset}
        </Button>
      </form>

      <button
        type="button"
        disabled={submitting}
        onClick={onBackToSignIn}
        className="t-ui-sm text-accent hover:text-accent-hover min-h-11 self-start rounded-md px-1 py-2 text-left font-medium transition-colors disabled:opacity-45"
      >
        {nl.auth.backToSignIn}
      </button>
    </div>
  );
}
