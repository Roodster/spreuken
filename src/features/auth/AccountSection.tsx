import { useState, type ReactElement } from 'react';
import { User } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { Surface } from '@/components/ui/Surface';
import { getUserLabel, type AuthErrorCode } from '@/domain/auth';
import { useProgress } from '@/features/progress/useProgress';
import { useToast } from '@/features/toast/useToast';
import { nl } from '@/i18n/nl';
import { AuthDialog } from './AuthDialog';
import { ChangePasswordDialog } from './ChangePasswordDialog';
import { DeleteAccountDialog } from './DeleteAccountDialog';
import { SyncStatusIndicator } from './SyncStatusIndicator';
import { useAuth } from './useAuth';

export function AccountSection(): ReactElement {
  const { state, isMock, signOut } = useAuth();
  const { syncStatus, syncNow } = useProgress();
  const { showToast } = useToast();
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<AuthErrorCode | null>(null);

  const handleSignOut = async (): Promise<void> => {
    setSignOutError(null);
    setSigningOut(true);
    const result = await signOut();
    setSigningOut(false);

    if (result.ok) {
      showToast(nl.auth.signedOutToast, 'success');
      return;
    }

    setSignOutError(result.code);
  };

  const renderContent = (): ReactElement => {
    switch (state.status) {
      case 'loading':
        return (
          <div className="flex flex-col gap-2" aria-busy="true">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-11 w-32" />
          </div>
        );

      case 'disabled':
        return <p className="t-ui text-text-muted">{nl.auth.localOnlyNotice}</p>;

      case 'signed-out':
        return (
          <>
            <p className="t-ui text-text-muted">{nl.auth.signedOutDescription}</p>
            <div className="pt-1">
              <Button variant="primary" onClick={() => setAuthDialogOpen(true)}>
                {nl.auth.signInButton}
              </Button>
            </div>
          </>
        );

      case 'signed-in': {
        const label = getUserLabel(state.user);
        const showEmailSubline =
          state.user.email !== null &&
          state.user.email.trim().length > 0 &&
          state.user.email.trim() !== label;

        return (
          <>
            <div
              role="group"
              aria-label={nl.auth.signedInAs(label)}
              className="border-border bg-surface-sub flex items-center gap-3 rounded-lg border px-4 py-3"
            >
              <User
                size={18}
                strokeWidth={1.75}
                aria-hidden="true"
                className="text-text-muted shrink-0"
              />
              <div className="min-w-0">
                <p className="t-ui text-text truncate font-medium">{label}</p>
                {showEmailSubline ? (
                  <p className="t-ui-sm text-text-muted truncate">{state.user.email}</p>
                ) : null}
              </div>
            </div>

            <SyncStatusIndicator
              syncStatus={syncStatus}
              onRetry={() => {
                void syncNow();
              }}
            />

            {signOutError ? (
              <StatusMessage tone="error" message={nl.auth.errors[signOutError]} />
            ) : null}

            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="secondary"
                loading={signingOut}
                onClick={() => {
                  void handleSignOut();
                }}
              >
                {nl.auth.signOutButton}
              </Button>
              <Button
                variant="secondary"
                disabled={signingOut}
                onClick={() => setChangePasswordOpen(true)}
              >
                {nl.auth.changePasswordButton}
              </Button>
              <Button
                variant="ghost"
                disabled={signingOut}
                className="text-danger hover:text-danger"
                onClick={() => setDeleteDialogOpen(true)}
              >
                {nl.auth.deleteAccountButton}
              </Button>
            </div>
          </>
        );
      }
    }
  };

  return (
    <Surface variant="elevated" className="rounded-card flex flex-col gap-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="t-heading text-text">{nl.auth.heading}</h2>
        {isMock ? (
          <span className="border-border bg-surface-sub t-ui-sm text-text-muted rounded-pill border px-2.5 py-0.5">
            {nl.auth.mockModeBadge}
          </span>
        ) : null}
      </div>

      {isMock ? <p className="t-ui-sm text-text-muted">{nl.auth.mockModeNotice}</p> : null}

      {renderContent()}

      {state.status !== 'disabled' ? (
        <>
          <AuthDialog open={authDialogOpen} onClose={() => setAuthDialogOpen(false)} />
          <ChangePasswordDialog
            open={changePasswordOpen}
            onClose={() => setChangePasswordOpen(false)}
          />
          <DeleteAccountDialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)} />
        </>
      ) : null}
    </Surface>
  );
}
