import { useId, type ComponentPropsWithRef, type ReactElement, type ReactNode } from 'react';
import { clsx } from 'clsx';
import { AlertCircle, Search, X } from 'lucide-react';
import { nl } from '@/i18n/nl';
import { IconButton } from './IconButton';

export interface TextFieldProps extends Omit<ComponentPropsWithRef<'input'>, 'id'> {
  readonly id?: string;
  readonly label: string;
  readonly labelHidden?: boolean;
  readonly clearLabel?: string;
  readonly hint?: string;
  readonly error?: string;
  readonly endAdornment?: ReactNode;
  readonly onClear?: () => void;
}

export function TextField({
  id,
  label,
  labelHidden = false,
  clearLabel = nl.common.clearSearch,
  hint,
  error,
  endAdornment,
  type = 'text',
  value,
  onClear,
  className,
  ...props
}: TextFieldProps): ReactElement {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ');
  const isSearch = type === 'search';
  const showClear = isSearch && typeof value === 'string' && value.length > 0 && Boolean(onClear);

  return (
    <div className={clsx('flex flex-col gap-1.5', className)}>
      <label htmlFor={inputId} className={labelHidden ? 'sr-only' : 't-ui text-text font-medium'}>
        {label}
      </label>
      <div
        className={clsx(
          'bg-surface ease-standard focus-within:border-accent flex min-h-12 items-center gap-2 rounded-md border px-3 transition-colors duration-(--dur-fast)',
          error ? 'border-danger' : 'border-border-strong/60',
        )}
      >
        {isSearch ? (
          <Search
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
            className="text-text-muted shrink-0"
          />
        ) : null}
        <input
          id={inputId}
          type={type}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className="text-text placeholder:text-text-muted min-h-11 w-full bg-transparent text-base focus:outline-none"
          {...props}
        />
        {showClear && onClear ? (
          <IconButton label={clearLabel} variant="ghost" onClick={onClear}>
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </IconButton>
        ) : null}
        {endAdornment ?? null}
      </div>
      {hint ? (
        <p id={hintId} className="t-ui-sm text-text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="t-ui-sm text-danger flex items-center gap-1.5">
          <AlertCircle size={16} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
