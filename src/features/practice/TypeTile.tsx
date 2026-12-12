import type { ReactElement } from 'react';
import { clsx } from 'clsx';
import { Check } from 'lucide-react';
import type { PhraseType } from '@/domain/phrase';
import { nl } from '@/i18n/nl';

export interface TypeTileProps {
  readonly type: PhraseType;
  readonly count: number;
  readonly selected: boolean;
  readonly onToggle: (type: PhraseType) => void;
}

export function TypeTile({ type, count, selected, onToggle }: TypeTileProps): ReactElement {
  return (
    <label
      className={clsx(
        'press gap-f2 rounded-stone p-f4 has-[:focus-visible]:outline-lapis relative flex min-h-22 cursor-pointer flex-col justify-between has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3',
        selected
          ? 'recess border-lapis bg-marble-sunken text-lapis'
          : 'relief-md border-vein bg-marble-raised text-ink hover:bg-marble',
      )}
    >
      <input
        type="checkbox"
        checked={selected}
        onChange={() => onToggle(type)}
        className="sr-only"
      />
      <div className="gap-f2 flex items-start justify-between">
        <span className={clsx('t-heading', selected ? 'text-lapis' : 'text-ink')}>
          {nl.phraseType[type].plural}
        </span>
        <span
          aria-hidden="true"
          className={clsx(
            'rounded-chip inline-flex size-6 shrink-0 items-center justify-center border',
            selected ? 'border-lapis bg-lapis text-on-lapis' : 'border-edge bg-transparent',
          )}
        >
          {selected ? <Check size={16} strokeWidth={1.5} /> : null}
        </span>
      </div>
      <span className="t-ui-sm text-ink-muted">{nl.practice.available(count)}</span>
    </label>
  );
}
