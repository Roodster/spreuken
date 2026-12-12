import type { ReactElement } from 'react';
import { Link, useNavigate } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Keystone } from '@/components/ui/Keystone';
import { Ornament } from '@/components/ui/Ornament';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Surface } from '@/components/ui/Surface';
import { nl } from '@/i18n/nl';
import type { PracticeSummaryData } from './practiceReducer';

export interface PracticeSummaryProps {
  readonly summary: PracticeSummaryData;
  readonly onRetryMissed: () => void;
}

export function PracticeSummary({ summary, onRetryMissed }: PracticeSummaryProps): ReactElement {
  const navigate = useNavigate();

  return (
    <div className="gap-f5 mx-auto flex max-w-2xl flex-col">
      <PageHeader eyebrow={nl.pages.practice.eyebrow} title={nl.practice.doneTitle} />

      <Surface variant="raised" className="gap-f4 p-f5 flex flex-col">
        <p className="t-title text-ink tabular-nums">
          {nl.practice.doneScore(summary.knownCount, summary.total)}
        </p>

        <ProgressBar
          value={summary.knownCount}
          max={summary.total}
          label={nl.practice.doneTitle}
          valueText={nl.practice.progress(summary.knownCount, summary.total)}
        />

        {summary.allKnown ? (
          <div className="gap-f3 pt-f2 flex flex-col">
            <Ornament />
            <p className="t-reading text-ink">{nl.practice.doneAll}</p>
          </div>
        ) : (
          <p className="t-reading text-ink-muted">{nl.practice.doneFlavour}</p>
        )}
      </Surface>

      {summary.missed.length > 0 ? (
        <section className="gap-f3 flex flex-col">
          <h2 className="t-heading text-ink">{nl.practice.missedHeading}</h2>
          <ul className="gap-f2 flex flex-col">
            {summary.missed.map((phrase) => (
              <li key={phrase.id}>
                <Link
                  to={`/alle/${phrase.id}`}
                  className="relief-sm press gap-f3 rounded-stone bg-marble-raised px-f4 py-f3 text-ink hover:shadow-relief-md flex min-h-14 items-center justify-between"
                >
                  <span className="t-reading text-ink">{phrase.text}</span>
                  <Keystone type={phrase.type} className="shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="gap-f3 flex flex-col">
        {summary.missed.length > 0 ? (
          <Button variant="primary" size="lg" fullWidth onClick={onRetryMissed}>
            {nl.practice.retryMissed}
          </Button>
        ) : null}

        <div className="gap-f3 flex flex-wrap items-center">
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
