import { useState, type ReactElement } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { StatusMessage } from '@/components/ui/StatusMessage';
import type { AuthErrorCode } from '@/domain/auth';
import { useToast } from '@/features/toast/useToast';
import { nl } from '@/i18n/nl';
import { PasswordField } from './PasswordField';
import { useAuth } from './useAuth';

export interface DeleteAccountDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

export function DeleteAccountDialog({ open, onClose }: DeleteAccountDialogProps): ReactElement {
  const { deleteAccount } = useAuth();
  const { showToast } = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | undefined>(undefined);
  const [deleting, setDeleting] = useState(false);
  const [errorCode, setErrorCode] = useState<AuthErrorCode | null>(null);

  const resetFields = (): void => {
    setCurrentPassword('');
    setPasswordError(undefined);
    setErrorCode(null);
  };

  const handleClose = (): void => {
    if (deleting) {
      return;
    }
    resetFields();
    onClose();
  };

  const handleConfirm = async (): Promise<void> => {
    setErrorCode(null);
    if (currentPassword.length === 0) {
      setPasswordError(nl.auth.validation.currentPasswordRequired);
      return;
    }

    setDeleting(true);
    const result = await deleteAccount(currentPassword);
    setDeleting(false);

    if (result.ok) {
      resetFields();
      onClose();
      showToast(nl.auth.accountDeletedToast, 'success');
      return;
    }

    setErrorCode(result.code);
  };

  return (
    <Dialog open={open} onClose={handleClose} title={nl.auth.deleteTitle} destructive>
      {open ? (
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void handleConfirm();
          }}
        >
          <p className="t-ui text-text-muted">{nl.auth.deleteDescription}</p>

          {errorCode ? <StatusMessage tone="error" message={nl.auth.errors[errorCode]} /> : null}

          <PasswordField
            label={nl.auth.currentPasswordLabel}
            autoComplete="current-password"
            value={currentPassword}
            disabled={deleting}
            error={passwordError}
            onChange={(value) => {
              setCurrentPassword(value);
              if (passwordError !== undefined) {
                setPasswordError(undefined);
              }
            }}
          />

          <div className="mt-2 flex justify-end gap-2">
            <Button variant="secondary" disabled={deleting} onClick={handleClose}>
              {nl.common.cancel}
            </Button>
            <Button type="submit" variant="danger" loading={deleting}>
              {nl.auth.deleteConfirm}
            </Button>
          </div>
        </form>
      ) : null}
    </Dialog>
  );
}
