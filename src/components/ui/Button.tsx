import type { ComponentPropsWithRef, ReactElement, ReactNode } from 'react';
import { clsx } from 'clsx';
import { LoaderCircle } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';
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
  primary: 'bg-lapis text-on-lapis relief-md hover:bg-lapis-hover active:bg-lapis-pressed press',
  secondary: 'bg-marble-raised text-ink relief-md border-edge hover:bg-marble press',
  ghost: 'bg-transparent text-ink hover:underline active:opacity-80',
};

const SIZE_CLASSES: Readonly<Record<ButtonSize, string>> = {
  md: 'min-h-11 px-f4 py-f2',
  lg: 'min-h-14 px-f5 py-f3',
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
        't-ui gap-f2 rounded-stone inline-flex cursor-pointer items-center justify-center font-semibold',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth && 'w-full',
        isDisabled && 'hatch cursor-not-allowed opacity-55 shadow-none',
        className,
      )}
      {...props}
    >
      {loading ? (
        <LoaderCircle size={20} strokeWidth={1.5} aria-hidden="true" className="animate-spin" />
      ) : (
        iconStart
      )}
      <span>{children}</span>
      {!loading ? iconEnd : null}
    </button>
  );
}
