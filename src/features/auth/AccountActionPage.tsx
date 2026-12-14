import { useEffect, useState, type ReactElement } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { Surface } from '@/components/ui/Surface';
import { parseAccountActionParams, type AuthErrorCode } from '@/domain/auth';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { nl } from '@/i18n/nl';
import { NewPasswordForm } from './NewPasswordForm';
import { useAuth } from './useAuth';

const SETTINGS_ROUTE = '/instellingen';

type VerificationState =
  | { readonly oobCode: string; readonly kind: 'ready'; readonly email: string }
  | { readonly oobCode: string; readonly kind: 'code-error'; readonly code: AuthErrorCode }
  | { readonly oobCode: string; readonly kind: 'completed' };

type ActionPageView =
  | { readonly kind: 'disabled' }
  | { readonly kind: 'invalid-link' }
  | { readonly kind: 'verifying' }
  | { readonly kind: 'code-error'; readonly code: AuthErrorCode }
  | { readonly kind: 'ready'; readonly oobCode: string; readonly email: string }
  | { readonly kind: 'completed' };

export function AccountActionPage(): ReactElement {
  useDocumentTitle(nl.auth.actionPageTitle);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { state: authState, verifyPasswordResetCode, confirmPasswordReset } = useAuth();
  const [verification, setVerification] = useState<VerificationState | null>(null);

  const parsed = parseAccountActionParams(searchParams.toString());
  const activeOobCode =
    authState.status !== 'disabled' && parsed.kind === 'reset-password' ? parsed.oobCode : null;

  useEffect(() => {
    if (activeOobCode === null) {
      return undefined;
    }

    let cancelled = false;
    void verifyPasswordResetCode(activeOobCode).then((result) => {
      if (cancelled) {
        return;
      }
      if (result.ok) {
        setVerification({ oobCode: activeOobCode, kind: 'ready', email: result.value });
        return;
      }
      setVerification({ oobCode: activeOobCode, kind: 'code-error', code: result.code });
    });

    return () => {
      cancelled = true;
    };
  }, [activeOobCode, verifyPasswordResetCode]);

  const view: ActionPageView = (() => {
    if (authState.status === 'disabled') {
      return { kind: 'disabled' };
    }
    if (parsed.kind === 'invalid') {
      return { kind: 'invalid-link' };
    }
    if (verification?.oobCode === parsed.oobCode) {
      return verification;
    }
    return { kind: 'verifying' };
  })();

  const renderCardBody = (): ReactElement => {
    switch (view.kind) {
      case 'disabled':
        return (
          <>
            <p className="t-ui text-text-muted">{nl.auth.localOnlyNotice}</p>
            <div>
              <Button variant="secondary" onClick={() => void navigate(SETTINGS_ROUTE)}>
                {nl.auth.goToSettings}
              </Button>
            </div>
          </>
        );

      case 'invalid-link':
        return (
          <>
            <StatusMessage tone="error" message={nl.auth.actionInvalidLink} />
            <div>
              <Button variant="primary" onClick={() => void navigate(SETTINGS_ROUTE)}>
                {nl.auth.goToSettings}
              </Button>
            </div>
          </>
        );

      case 'verifying':
        return (
          <div className="flex flex-col gap-3" aria-busy="true">
            <p className="t-ui text-text-muted">{nl.auth.actionVerifying}</p>
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        );

      case 'code-error':
        return (
          <>
            <StatusMessage
              tone="error"
              message={
                view.code === 'expired-action-code' || view.code === 'invalid-action-code'
                  ? nl.auth.actionExpiredLink
                  : nl.auth.errors[view.code]
              }
            />
            <div>
              <Button variant="primary" onClick={() => void navigate(SETTINGS_ROUTE)}>
                {nl.auth.goToSettings}
              </Button>
            </div>
          </>
        );

      case 'completed':
        return (
          <>
            <StatusMessage tone="success" message={nl.auth.actionSuccess} />
            <div>
              <Button variant="primary" onClick={() => void navigate(SETTINGS_ROUTE)}>
                {nl.auth.goToSignIn}
              </Button>
            </div>
          </>
        );

      case 'ready':
        return (
          <NewPasswordForm
            email={view.email}
            onSubmitPassword={(newPassword) => confirmPasswordReset(view.oobCode, newPassword)}
            onInvalidCode={(code) =>
              setVerification({ oobCode: view.oobCode, kind: 'code-error', code })
            }
            onCompleted={() => setVerification({ oobCode: view.oobCode, kind: 'completed' })}
          />
        );
    }
  };

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <PageHeader eyebrow={nl.auth.actionPageEyebrow} title={nl.auth.actionPageTitle} />
      <Surface variant="elevated" className="rounded-card flex flex-col gap-4 p-6">
        {renderCardBody()}
      </Surface>
    </div>
  );
}

export default AccountActionPage;
