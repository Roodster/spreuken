import type { ComponentPropsWithRef, ReactElement, ReactNode } from 'react';
import { clsx } from 'clsx';
import { LoaderCircle } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'lg';

export interface ButtonProps extends ComponentPropsWithRef<'button'> {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly loading?: boolean;
  readonly iconStart?: ReactNode;
  readonly iconEnd?: ReactNode;
  readonly fullWidth?: boolean;
}

const VARIANT_CLASSES: Readonly<Record<ButtonVariant, string>> = {
  primary:
    'bg-accent text-on-accent shadow-elev-sm hover:bg-accent-hover active:bg-accent-pressed press',
  secondary:
    'bg-surface text-text border border-border-strong/50 shadow-elev-sm hover:bg-surface-sub press',
  ghost: 'bg-transparent text-text-muted hover:bg-surface-sub hover:text-text press',
  danger: 'bg-danger text-on-accent shadow-elev-sm hover:opacity-90 press',
};

const SIZE_CLASSES: Readonly<Record<ButtonSize, string>> = {
  md: 'min-h-11 px-4 py-2',
  lg: 'min-h-13 px-5 py-3',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  iconStart,
  iconEnd,
  fullWidth = false,
  type = 'button',
  className,
  children,
  ...props
}: ButtonProps): ReactElement {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={clsx(
        't-ui inline-flex cursor-pointer items-center justify-center gap-2 rounded-md font-medium',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth && 'w-full',
        isDisabled && 'cursor-not-allowed opacity-45 shadow-none',
        className,
      )}
      {...props}
    >
      {loading ? (
        <LoaderCircle size={18} strokeWidth={1.75} aria-hidden="true" className="animate-spin" />
      ) : (
        iconStart
      )}
      <span>{children}</span>
      {!loading ? iconEnd : null}
    </button>
  );
}
