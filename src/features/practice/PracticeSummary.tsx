import type { ReactElement } from 'react';
import { Link, useNavigate } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Divider } from '@/components/ui/Divider';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Surface } from '@/components/ui/Surface';
import { TypeBadge } from '@/components/ui/TypeBadge';
import { nl } from '@/i18n/nl';
import type { PracticeSummaryData } from './practiceReducer';

export interface PracticeSummaryProps {
  readonly summary: PracticeSummaryData;
  readonly onRetryMissed: () => void;
}

export function PracticeSummary({ summary, onRetryMissed }: PracticeSummaryProps): ReactElement {
  const navigate = useNavigate();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader eyebrow={nl.pages.practice.eyebrow} title={nl.practice.doneTitle} />

      <Surface variant="elevated" className="rounded-card flex flex-col gap-4 p-6">
        <p className="t-title text-text tabular-nums">
          {nl.practice.doneScore(summary.knownCount, summary.total)}
        </p>

        <ProgressBar
          value={summary.knownCount}
          max={summary.total}
          label={nl.practice.doneTitle}
          valueText={nl.practice.progress(summary.knownCount, summary.total)}
        />

        <Divider />

        <p className={summary.allKnown ? 't-reading text-text' : 't-reading text-text-muted'}>
          {summary.allKnown ? nl.practice.doneAll : nl.practice.doneFlavour}
        </p>
      </Surface>

      {summary.missed.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="t-heading text-text">{nl.practice.missedHeading}</h2>
          <ul className="divide-border border-border bg-surface shadow-elev-sm divide-y overflow-hidden rounded-lg border">
            {summary.missed.map((phrase) => (
              <li key={phrase.id}>
                <Link
                  to={`/alle/${phrase.id}`}
                  className="text-text ease-standard hover:bg-surface-sub/60 flex min-h-14 items-center justify-between gap-4 px-4 py-3.5 transition-colors duration-(--dur-fast)"
                >
                  <span className="t-reading text-text">{phrase.text}</span>
                  <TypeBadge type={phrase.type} className="shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="flex flex-col gap-3">
        {summary.missed.length > 0 ? (
          <Button variant="primary" size="lg" fullWidth onClick={onRetryMissed}>
            {nl.practice.retryMissed}
          </Button>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            onClick={() => {
              void navigate('/oefenen');
            }}
          >
            {nl.practice.newRound}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              void navigate('/');
            }}
          >
            {nl.practice.backToToday}
          </Button>
        </div>
      </div>
    </div>
  );
}
