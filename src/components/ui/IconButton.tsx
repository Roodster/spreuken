import type { ComponentPropsWithRef, ReactElement, ReactNode } from 'react';
import { clsx } from 'clsx';

export type IconButtonVariant = 'ghost' | 'secondary';

export interface IconButtonProps extends Omit<ComponentPropsWithRef<'button'>, 'aria-label'> {
  readonly label: string;
  readonly variant?: IconButtonVariant;
  readonly children: ReactNode;
}

const VARIANT_CLASSES: Readonly<Record<IconButtonVariant, string>> = {
  ghost: 'bg-transparent text-text-muted hover:bg-surface-sub hover:text-text press',
  secondary: 'bg-surface text-text border border-border shadow-elev-sm hover:bg-surface-sub press',
};

export function IconButton({
  label,
  variant = 'ghost',
  type = 'button',
  disabled = false,
  className,
  children,
  ...props
}: IconButtonProps): ReactElement {
  return (
    <button
      type={type}
      aria-label={label}
      disabled={disabled}
      className={clsx(
        'inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md',
        VARIANT_CLASSES[variant],
        disabled && 'cursor-not-allowed opacity-45 shadow-none',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
