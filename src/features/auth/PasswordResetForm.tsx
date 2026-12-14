import { useEffect, useState, type ReactElement } from 'react';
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

const RESEND_COOLDOWN_SECONDS = 30;
const COOLDOWN_TICK_MS = 1000;

export interface PasswordResetFormProps {
  readonly email: string;
  readonly onEmailChange: (value: string) => void;
  readonly onSendReset: (email: string) => Promise<AuthResult>;
  readonly onBackToSignIn: () => void;
  readonly onSubmittingChange?: (submitting: boolean) => void;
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
  onSubmittingChange,
}: PasswordResetFormProps): ReactElement {
  const [emailError, setEmailError] = useState<EmailValidationError | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [errorCode, setErrorCode] = useState<AuthErrorCode | null>(null);

  useEffect(() => {
    if (cooldownSeconds <= 0) {
      return undefined;
    }

    const timerId = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, COOLDOWN_TICK_MS);

    return () => {
      window.clearInterval(timerId);
    };
  }, [cooldownSeconds]);

  const handleSubmit = async (): Promise<void> => {
    const validationError = validateEmailInput(email);
    setEmailError(validationError);
    setErrorCode(null);
    setSent(false);

    if (validationError !== undefined) {
      return;
    }

    setSubmitting(true);
    onSubmittingChange?.(true);
    const result = await onSendReset(email);
    setSubmitting(false);
    onSubmittingChange?.(false);

    if (result.ok) {
      setSent(true);
      setCooldownSeconds(RESEND_COOLDOWN_SECONDS);
      return;
    }

    setErrorCode(result.code);
  };

  const buttonLabel =
    cooldownSeconds > 0
      ? nl.auth.resendCooldown(cooldownSeconds)
      : sent
        ? nl.auth.resendReset
        : nl.auth.submitReset;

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
            if (sent) {
              setSent(false);
            }
            if (errorCode !== null) {
              setErrorCode(null);
            }
            if (cooldownSeconds > 0) {
              setCooldownSeconds(0);
            }
          }}
        />

        {errorCode ? <StatusMessage tone="error" message={nl.auth.errors[errorCode]} /> : null}
        {sent ? (
          <div className="flex flex-col gap-2">
            <StatusMessage tone="success" message={nl.auth.resetSent} />
            <p className="t-ui-sm text-text-muted">{nl.auth.resetSentHint}</p>
          </div>
        ) : null}

        <Button
          type="submit"
          variant="primary"
          fullWidth
          loading={submitting}
          disabled={submitting || cooldownSeconds > 0}
        >
          {buttonLabel}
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
