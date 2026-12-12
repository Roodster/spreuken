import { useId, type ComponentPropsWithRef, type ReactElement } from 'react';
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
  readonly onClear?: () => void;
}

export function TextField({
  id,
  label,
  labelHidden = false,
  clearLabel = nl.common.clearSearch,
  hint,
  error,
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
    <div className={clsx('gap-f1 flex flex-col', className)}>
      <label htmlFor={inputId} className={labelHidden ? 'sr-only' : 't-ui text-ink font-medium'}>
        {label}
      </label>
      <div
        className={clsx(
          'recess gap-f2 rounded-stone bg-marble-sunken px-f3 flex min-h-11 items-center border',
          error ? 'border-danger' : 'border-edge',
        )}
      >
        {isSearch ? (
          <Search size={20} strokeWidth={1.5} aria-hidden="true" className="text-edge shrink-0" />
        ) : null}
        <input
          id={inputId}
          type={type}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className="text-ink placeholder:text-ink-muted min-h-11 w-full bg-transparent text-base focus:outline-none"
          {...props}
        />
        {showClear && onClear ? (
          <IconButton label={clearLabel} variant="ghost" onClick={onClear}>
            <X size={20} strokeWidth={1.5} aria-hidden="true" />
          </IconButton>
        ) : null}
      </div>
      {hint ? (
        <p id={hintId} className="t-ui-sm text-ink-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="t-ui-sm gap-f1 text-danger flex items-center">
          <AlertCircle size={16} strokeWidth={1.5} aria-hidden="true" className="shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
