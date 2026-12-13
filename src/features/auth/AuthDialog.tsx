import { useState, type ReactElement } from 'react';
import { LogIn } from 'lucide-react';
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
type PendingAction = 'none' | 'google' | 'email';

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
  const { signInWithGoogle, signInWithEmail, registerWithEmail, sendPasswordReset } = useAuth();
  const { showToast } = useToast();
  const [mode, setMode] = useState<AuthDialogMode>('sign-in');
  const [email, setEmail] = useState('');
  const [pendingAction, setPendingAction] = useState<PendingAction>('none');
  const [errorCode, setErrorCode] = useState<AuthErrorCode | null>(null);
  const [formSessionKey, setFormSessionKey] = useState(0);

  const busy = pendingAction !== 'none';

  const resetAndClose = (): void => {
    setMode('sign-in');
    setErrorCode(null);
    setPendingAction('none');
    setFormSessionKey((prev) => prev + 1);
    onClose();
  };

  const switchMode = (nextMode: AuthDialogMode): void => {
    setMode(nextMode);
    setErrorCode(null);
  };

  const handleGoogleSignIn = async (): Promise<void> => {
    setErrorCode(null);
    setPendingAction('google');
    const result = await signInWithGoogle();
    setPendingAction('none');

    if (result.ok) {
      resetAndClose();
      showToast(nl.auth.signedInToast, 'success');
      return;
    }

    if (result.code === 'popup-closed') {
      return;
    }

    setErrorCode(result.code);
  };

  const handleEmailSubmit = async (submittedEmail: string, password: string): Promise<void> => {
    setErrorCode(null);
    setPendingAction('email');
    const result =
      mode === 'register'
        ? await registerWithEmail(submittedEmail, password)
        : await signInWithEmail(submittedEmail, password);
    setPendingAction('none');

    if (result.ok) {
      const toastMessage =
        mode === 'register' ? nl.auth.accountCreatedToast : nl.auth.signedInToast;
      resetAndClose();
      showToast(toastMessage, 'success');
      return;
    }

    setErrorCode(result.code);
  };

  return (
    <Dialog open={open} onClose={resetAndClose} title={getDialogTitle(mode)}>
      {mode === 'reset' ? (
        <PasswordResetForm
          key={`reset-${String(formSessionKey)}`}
          email={email}
          onEmailChange={setEmail}
          onSendReset={sendPasswordReset}
          onBackToSignIn={() => switchMode('sign-in')}
        />
      ) : (
        <div className="flex flex-col gap-4">
          <Button
            variant="secondary"
            fullWidth
            loading={pendingAction === 'google'}
            disabled={busy}
            iconStart={<LogIn size={18} strokeWidth={1.75} aria-hidden="true" />}
            onClick={() => {
              void handleGoogleSignIn();
            }}
          >
            {nl.auth.continueWithGoogle}
          </Button>

          <div className="flex items-center gap-3" aria-hidden="true">
            <span className="bg-border h-px flex-1" />
            <span className="t-ui-sm text-text-muted">{nl.auth.orDivider}</span>
            <span className="bg-border h-px flex-1" />
          </div>

          {errorCode ? <StatusMessage tone="error" message={nl.auth.errors[errorCode]} /> : null}

          <EmailAuthForm
            key={`${mode}-${String(formSessionKey)}`}
            mode={mode}
            email={email}
            onEmailChange={setEmail}
            busy={busy}
            submitting={pendingAction === 'email'}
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
        </div>
      )}
    </Dialog>
  );
}
