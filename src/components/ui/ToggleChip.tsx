import type { ComponentPropsWithRef, ReactElement } from 'react';
import { clsx } from 'clsx';
import { Check } from 'lucide-react';

export interface ToggleChipProps extends Omit<ComponentPropsWithRef<'button'>, 'aria-pressed'> {
  readonly pressed: boolean;
  readonly onPressedChange: (next: boolean) => void;
}

export function ToggleChip({
  pressed,
  onPressedChange,
  disabled = false,
  className,
  children,
  onClick,
  ...props
}: ToggleChipProps): ReactElement {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) {
          onPressedChange(!pressed);
        }
      }}
      className={clsx(
        't-ui gap-f2 rounded-chip px-f4 py-f2 press inline-flex min-h-11 cursor-pointer items-center justify-center font-medium',
        pressed
          ? 'recess border-lapis bg-marble-sunken text-lapis font-semibold'
          : 'relief-sm border-edge bg-marble-raised text-ink hover:bg-marble',
        disabled && 'hatch cursor-not-allowed opacity-55 shadow-none',
        className,
      )}
      {...props}
    >
      {pressed ? <Check size={16} strokeWidth={1.5} aria-hidden="true" /> : null}
      <span>{children}</span>
    </button>
  );
}
