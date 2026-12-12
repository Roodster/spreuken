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
        'scultura-dialog relief-lg rounded-stone bg-marble-raised text-ink m-auto w-full max-w-md p-0',
        className,
      )}
    >
      <div className="hatch border-vein h-2 w-full border-b" aria-hidden="true" />
      <div className="p-f4">
        <div className="gap-f3 flex items-start justify-between">
          <h2 id={titleId} className="t-heading text-ink">
            {title}
          </h2>
          <IconButton label={nl.common.close} variant="ghost" onClick={onClose}>
            <X size={20} strokeWidth={1.5} aria-hidden="true" />
          </IconButton>
        </div>
        <div className="mt-f3">{children}</div>
      </div>
    </dialog>
  );
}
