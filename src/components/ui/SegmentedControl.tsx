import { useRef, type KeyboardEvent, type ReactElement, type ReactNode } from 'react';
import { clsx } from 'clsx';

export interface SegmentedOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly icon?: ReactNode;
}

export interface SegmentedControlProps<T extends string> {
  readonly options: readonly SegmentedOption<T>[];
  readonly value: T;
  readonly onChange: (next: T) => void;
  readonly label: string;
  readonly className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: SegmentedControlProps<T>): ReactElement {
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const selectByIndex = (index: number): void => {
    const option = options[index];
    if (!option) {
      return;
    }
    onChange(option.value);
    buttonRefs.current[index]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number): void => {
    const count = options.length;
    if (count === 0) {
      return;
    }

    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        event.preventDefault();
        selectByIndex((currentIndex + 1) % count);
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        event.preventDefault();
        selectByIndex((currentIndex - 1 + count) % count);
        break;
      case 'Home':
        event.preventDefault();
        selectByIndex(0);
        break;
      case 'End':
        event.preventDefault();
        selectByIndex(count - 1);
        break;
      default:
        break;
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={clsx(
        'border-border bg-surface-sub inline-flex flex-wrap gap-1 rounded-lg border p-1',
        className,
      )}
    >
      {options.map((option, index) => {
        const isSelected = option.value === value;
        return (
          <button
            key={option.value}
            ref={(element) => {
              buttonRefs.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={isSelected}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={clsx(
              't-ui ease-standard inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-md px-3 py-2 transition-colors duration-(--dur-fast)',
              isSelected
                ? 'bg-surface text-text shadow-elev-sm font-medium'
                : 'text-text-muted hover:text-text',
            )}
          >
            {option.icon}
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
