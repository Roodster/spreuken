import { useState, type ReactElement } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { StatusMessage } from '@/components/ui/StatusMessage';
import type { AuthErrorCode } from '@/domain/auth';
import { useToast } from '@/features/toast/useToast';
import { nl } from '@/i18n/nl';
import { EmailAuthForm } from './EmailAuthForm';
import { PasswordResetForm } from './PasswordResetForm';
import { useAuth } from './useAuth';

type AuthDialogMode = 'sign-in' | 'register' | 'reset';

export interface AuthDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

function getDialogTitle(mode: AuthDialogMode): string {
  switch (mode) {
    case 'sign-in':
      return nl.auth.dialogSignInTitle;
    case 'register':
      return nl.auth.dialogRegisterTitle;
    case 'reset':
      return nl.auth.dialogResetTitle;
  }
}

export function AuthDialog({ open, onClose }: AuthDialogProps): ReactElement {
  const { isMock, signInWithEmail, registerWithEmail, sendPasswordReset } = useAuth();
  const { showToast } = useToast();
  const [mode, setMode] = useState<AuthDialogMode>('sign-in');
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [errorCode, setErrorCode] = useState<AuthErrorCode | null>(null);
  const [formSessionKey, setFormSessionKey] = useState(0);

  const busy = submitting || resetSubmitting;

  const clearDialogState = (): void => {
    setMode('sign-in');
    setEmail('');
    setErrorCode(null);
    setSubmitting(false);
    setResetSubmitting(false);
    setFormSessionKey((prev) => prev + 1);
  };

  const resetAndClose = (): void => {
    if (busy) {
      return;
    }
    clearDialogState();
    onClose();
  };

  const switchMode = (nextMode: AuthDialogMode): void => {
    setMode(nextMode);
    setErrorCode(null);
  };

  const handleEmailSubmit = async (submittedEmail: string, password: string): Promise<void> => {
    setErrorCode(null);
    setSubmitting(true);
    const result =
      mode === 'register'
        ? await registerWithEmail(submittedEmail, password)
        : await signInWithEmail(submittedEmail, password);
    setSubmitting(false);

    if (result.ok) {
      const toastMessage =
        mode === 'register' ? nl.auth.accountCreatedToast : nl.auth.signedInToast;
      clearDialogState();
      onClose();
      showToast(toastMessage, 'success');
      return;
    }

    setErrorCode(result.code);
  };

  return (
    <Dialog open={open} onClose={resetAndClose} title={getDialogTitle(mode)}>
      {open ? (
        <div className="flex flex-col gap-4">
          {isMock ? (
            <div className="border-border bg-surface-sub rounded-lg border px-3 py-2">
              <p className="t-ui-sm text-text font-medium">{nl.auth.mockModeBadge}</p>
              <p className="t-ui-sm text-text-muted">{nl.auth.mockModeNotice}</p>
            </div>
          ) : null}

          {mode === 'reset' ? (
            <PasswordResetForm
              key={`reset-${String(formSessionKey)}`}
              email={email}
              onEmailChange={setEmail}
              onSendReset={sendPasswordReset}
              onBackToSignIn={() => switchMode('sign-in')}
              onSubmittingChange={setResetSubmitting}
            />
          ) : (
            <>
              {errorCode ? (
                <div className="flex flex-col gap-2">
                  <StatusMessage tone="error" message={nl.auth.errors[errorCode]} />
                  {mode === 'register' && errorCode === 'email-already-in-use' ? (
                    <Button
                      variant="secondary"
                      disabled={busy}
                      onClick={() => switchMode('sign-in')}
                    >
                      {nl.auth.switchToSignInWithEmail}
                    </Button>
                  ) : null}
                </div>
              ) : null}

              <EmailAuthForm
                key={`${mode}-${String(formSessionKey)}`}
                mode={mode}
                email={email}
                onEmailChange={setEmail}
                busy={busy}
                submitting={submitting}
                onSubmit={handleEmailSubmit}
              />

              <div className="flex flex-col items-start gap-1 pt-1">
                {mode === 'sign-in' ? (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => switchMode('reset')}
                      className="t-ui-sm text-accent hover:text-accent-hover min-h-11 rounded-md px-1 py-2 text-left font-medium transition-colors disabled:opacity-45"
                    >
                      {nl.auth.forgotPassword}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => switchMode('register')}
                      className="t-ui-sm text-text-muted hover:text-text min-h-11 rounded-md px-1 py-2 text-left font-medium transition-colors disabled:opacity-45"
                    >
                      {nl.auth.switchToRegister}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => switchMode('sign-in')}
                    className="t-ui-sm text-text-muted hover:text-text min-h-11 rounded-md px-1 py-2 text-left font-medium transition-colors disabled:opacity-45"
                  >
                    {nl.auth.switchToSignIn}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      ) : null}
    </Dialog>
  );
}
