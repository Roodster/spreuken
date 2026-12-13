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
        'press ease-standard has-[:focus-visible]:outline-accent relative flex min-h-22 cursor-pointer flex-col justify-between gap-2 rounded-lg border p-4 transition-colors duration-(--dur-fast) has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2',
        selected
          ? 'border-accent bg-accent-soft/60 text-accent'
          : 'border-border bg-surface text-text shadow-elev-sm hover:border-border-strong',
      )}
    >
      <input
        type="checkbox"
        checked={selected}
        onChange={() => onToggle(type)}
        className="sr-only"
      />
      <div className="flex items-start justify-between gap-2">
        <span className={clsx('t-heading', selected ? 'text-accent' : 'text-text')}>
          {nl.phraseType[type].plural}
        </span>
        <span
          aria-hidden="true"
          className={clsx(
            'inline-flex size-5 shrink-0 items-center justify-center rounded-sm border',
            selected
              ? 'border-accent bg-accent text-on-accent'
              : 'border-border-strong bg-transparent',
          )}
        >
          {selected ? <Check size={14} strokeWidth={1.75} /> : null}
        </span>
      </div>
      <span className="t-ui-sm text-text-muted tabular-nums">{nl.practice.available(count)}</span>
    </label>
  );
}
