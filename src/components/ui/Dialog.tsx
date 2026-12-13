import { useEffect, useId, useRef, type ReactElement, type ReactNode } from 'react';
import { clsx } from 'clsx';
import { X } from 'lucide-react';
import { nl } from '@/i18n/nl';
import { IconButton } from './IconButton';

export interface DialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly destructive?: boolean;
  readonly children: ReactNode;
  readonly className?: string;
}

export function Dialog({
  open,
  onClose,
  title,
  destructive = false,
  children,
  className,
}: DialogProps): ReactElement {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (open) {
      if (!dialog.open) {
        openerRef.current =
          document.activeElement instanceof HTMLElement ? document.activeElement : null;
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
      openerRef.current?.focus();
      openerRef.current = null;
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || destructive) {
      return undefined;
    }

    const handleBackdropClick = (event: MouseEvent): void => {
      if (event.target === dialog) {
        onClose();
      }
    };

    dialog.addEventListener('click', handleBackdropClick);
    return () => {
      dialog.removeEventListener('click', handleBackdropClick);
    };
  }, [destructive, onClose]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className={clsx(
        'helder-dialog rounded-card border-border bg-surface text-text shadow-elev-lg m-auto w-full max-w-md border p-6',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id={titleId} className="t-heading text-text">
          {title}
        </h2>
        <IconButton label={nl.common.close} variant="ghost" onClick={onClose}>
          <X size={18} strokeWidth={1.75} aria-hidden="true" />
        </IconButton>
      </div>
      <div className="mt-4">{children}</div>
    </dialog>
  );
}
