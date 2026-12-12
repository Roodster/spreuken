import type { ComponentPropsWithRef, ReactElement, ReactNode } from 'react';
import { clsx } from 'clsx';

export type IconButtonVariant = 'ghost' | 'secondary';

export interface IconButtonProps extends Omit<ComponentPropsWithRef<'button'>, 'aria-label'> {
  readonly label: string;
  readonly variant?: IconButtonVariant;
  readonly children: ReactNode;
}

const VARIANT_CLASSES: Readonly<Record<IconButtonVariant, string>> = {
  ghost: 'bg-transparent text-ink hover:bg-marble-sunken press',
  secondary: 'bg-marble-raised text-ink relief-sm border-edge hover:bg-marble press',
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
        'rounded-stone inline-flex size-11 shrink-0 cursor-pointer items-center justify-center',
        VARIANT_CLASSES[variant],
        disabled && 'hatch cursor-not-allowed opacity-55 shadow-none',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
