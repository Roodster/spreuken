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
        't-ui press rounded-pill inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 border px-3.5 py-2',
        pressed
          ? 'border-accent bg-accent-soft text-accent font-medium'
          : 'border-border bg-surface text-text-muted hover:border-border-strong hover:text-text',
        disabled && 'cursor-not-allowed opacity-45 shadow-none',
        className,
      )}
      {...props}
    >
      {pressed ? <Check size={16} strokeWidth={1.75} aria-hidden="true" /> : null}
      <span>{children}</span>
    </button>
  );
}
