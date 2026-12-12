import { useId, useMemo, useState, type ReactElement } from 'react';
import { useNavigate } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { phrases as bundledPhrases } from '@/content/loadPhrases';
import { PHRASE_TYPES, type Phrase, type PhraseType } from '@/domain/phrase';
import type { PracticeCount } from '@/domain/practice';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { nl } from '@/i18n/nl';
import { createPracticeSeed } from '@/lib/seed';
import { TypeTile } from './TypeTile';

type CountOptionValue = '5' | '10' | '20' | 'all';

const COUNT_OPTIONS: readonly { readonly value: CountOptionValue; readonly label: string }[] = [
  { value: '5', label: '5' },
  { value: '10', label: '10' },
  { value: '20', label: '20' },
  { value: 'all', label: nl.practice.countAll },
];

function toPracticeCount(value: CountOptionValue): PracticeCount {
  if (value === 'all') {
    return 'all';
  }
  return Number(value) as 5 | 10 | 20;
}

export interface PracticePageProps {
  readonly phrasesList?: readonly Phrase[];
}

export function PracticePage({ phrasesList = bundledPhrases }: PracticePageProps): ReactElement {
  useDocumentTitle(nl.practice.title);
  const navigate = useNavigate();
  const helperId = useId();

  const [selectedTypes, setSelectedTypes] = useState<readonly PhraseType[]>(() => [
    ...PHRASE_TYPES,
  ]);
  const [countOption, setCountOption] = useState<CountOptionValue>('10');

  const countsByType = useMemo(() => {
    const counts: Record<PhraseType, number> = { proverb: 0, saying: 0, idiom: 0 };
    for (const phrase of phrasesList) {
      counts[phrase.type] += 1;
    }
    return counts;
  }, [phrasesList]);

  const poolSize = useMemo(
    () => selectedTypes.reduce((sum, type) => sum + countsByType[type], 0),
    [selectedTypes, countsByType],
  );

  const toggleType = (type: PhraseType): void => {
    setSelectedTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type],
    );
  };

  const count = toPracticeCount(countOption);
  const canStart = selectedTypes.length > 0 && poolSize > 0;

  let summaryText = '';
  if (selectedTypes.length > 0) {
    if (count === 'all' || poolSize < count) {
      summaryText = nl.practice.summaryAll(poolSize);
    } else {
      summaryText = nl.practice.summary(Math.min(count, poolSize), selectedTypes.length);
    }
  }

  const handleStart = (): void => {
    if (!canStart) {
      return;
    }
    const params = new URLSearchParams({
      types: selectedTypes.join(','),
      count: countOption,
      seed: createPracticeSeed(),
    });
    void navigate(`/oefenen/sessie?${params.toString()}`);
  };

  return (
    <div className="gap-f5 mx-auto flex max-w-2xl flex-col">
      <PageHeader
        eyebrow={nl.pages.practice.eyebrow}
        title={nl.practice.title}
        subtitle={nl.practice.intro}
      />

      <fieldset className="gap-f3 flex flex-col">
        <legend className="t-inscription mb-f2">{nl.practice.typeLegend}</legend>
        <div className="gap-f3 grid grid-cols-1 sm:grid-cols-3">
          {PHRASE_TYPES.map((type) => (
            <TypeTile
              key={type}
              type={type}
              count={countsByType[type]}
              selected={selectedTypes.includes(type)}
              onToggle={toggleType}
            />
          ))}
        </div>
      </fieldset>

      <fieldset className="gap-f3 flex flex-col">
        <legend className="t-inscription mb-f2">{nl.practice.countLegend}</legend>
        <SegmentedControl<CountOptionValue>
          label={nl.practice.countLegend}
          options={COUNT_OPTIONS}
          value={countOption}
          onChange={setCountOption}
          className="w-full"
        />
      </fieldset>

      <div className="gap-f3 pt-f2 flex flex-col">
        <p role="status" aria-live="polite" className="t-ui text-ink-muted">
          {summaryText}
        </p>

        <Button
          variant="primary"
          size="lg"
          fullWidth
          disabled={!canStart}
          aria-describedby={selectedTypes.length === 0 ? helperId : undefined}
          onClick={handleStart}
        >
          {nl.practice.start}
        </Button>

        {selectedTypes.length === 0 ? (
          <p id={helperId} className="t-ui-sm text-danger">
            {nl.practice.needType}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export default PracticePage;
