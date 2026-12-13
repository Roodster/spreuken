import { useState, type ReactElement } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { StatusMessage } from '@/components/ui/StatusMessage';
import type { AuthErrorCode } from '@/domain/auth';
import { useToast } from '@/features/toast/useToast';
import { nl } from '@/i18n/nl';
import { useAuth } from './useAuth';

export interface DeleteAccountDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

export function DeleteAccountDialog({ open, onClose }: DeleteAccountDialogProps): ReactElement {
  const { deleteAccount } = useAuth();
  const { showToast } = useToast();
  const [deleting, setDeleting] = useState(false);
  const [errorCode, setErrorCode] = useState<AuthErrorCode | null>(null);

  const handleClose = (): void => {
    if (deleting) {
      return;
    }
    setErrorCode(null);
    onClose();
  };

  const handleConfirm = async (): Promise<void> => {
    setErrorCode(null);
    setDeleting(true);
    const result = await deleteAccount();
    setDeleting(false);

    if (result.ok) {
      onClose();
      showToast(nl.auth.accountDeletedToast, 'success');
      return;
    }

    setErrorCode(result.code);
  };

  return (
    <Dialog open={open} onClose={handleClose} title={nl.auth.deleteTitle} destructive>
      <div className="flex flex-col gap-4">
        <p className="t-ui text-text-muted">{nl.auth.deleteDescription}</p>

        {errorCode ? <StatusMessage tone="error" message={nl.auth.errors[errorCode]} /> : null}

        <div className="mt-2 flex justify-end gap-2">
          <Button variant="secondary" disabled={deleting} onClick={handleClose}>
            {nl.common.cancel}
          </Button>
          <Button
            variant="danger"
            loading={deleting}
            onClick={() => {
              void handleConfirm();
            }}
          >
            {nl.auth.deleteConfirm}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
