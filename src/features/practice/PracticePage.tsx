import { useId, useMemo, useState, type ReactElement } from 'react';
import { useNavigate } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ToggleChip } from '@/components/ui/ToggleChip';
import { phrases as bundledPhrases } from '@/content/loadPhrases';
import {
  PHRASE_REGIONS,
  PHRASE_TYPES,
  type Phrase,
  type PhraseRegion,
  type PhraseType,
} from '@/domain/phrase';
import type { PracticeCount } from '@/domain/practice';
import { filterPhrasesByRegions, isAllRegions, normalizePhraseRegions } from '@/domain/progress';
import { useProgress } from '@/features/progress/useProgress';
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

function toCountOptionValue(count: PracticeCount): CountOptionValue {
  if (count === 'all') {
    return 'all';
  }
  return String(count) as CountOptionValue;
}

export interface PracticePageProps {
  readonly phrasesList?: readonly Phrase[];
}

export function PracticePage({ phrasesList = bundledPhrases }: PracticePageProps): ReactElement {
  useDocumentTitle(nl.practice.title);
  const navigate = useNavigate();
  const helperId = useId();
  const { state: progressState, setPracticeCount } = useProgress();

  const [selectedRegions, setSelectedRegions] = useState<readonly PhraseRegion[]>([]);
  const [selectedTypes, setSelectedTypes] = useState<readonly PhraseType[]>(() => [
    ...PHRASE_TYPES,
  ]);
  const [localCountOverride, setLocalCountOverride] = useState<CountOptionValue | null>(null);
  const storedCountOption: CountOptionValue =
    progressState.status === 'ready'
      ? toCountOptionValue(progressState.progress.settings.practiceCount)
      : '10';
  const countOption = localCountOverride ?? storedCountOption;

  const handleCountChange = (next: CountOptionValue): void => {
    setLocalCountOverride(next);
    setPracticeCount(toPracticeCount(next));
  };

  const countsByRegion = useMemo(() => {
    const counts: Record<PhraseRegion, number> = { nl: 0, be: 0 };
    for (const phrase of phrasesList) {
      counts[phrase.region] += 1;
    }
    return counts;
  }, [phrasesList]);

  const regionPool = useMemo(
    () => filterPhrasesByRegions(phrasesList, selectedRegions),
    [phrasesList, selectedRegions],
  );

  const countsByType = useMemo(() => {
    const counts: Record<PhraseType, number> = { proverb: 0, saying: 0, idiom: 0 };
    for (const phrase of regionPool) {
      counts[phrase.type] += 1;
    }
    return counts;
  }, [regionPool]);

  const poolSize = useMemo(
    () => selectedTypes.reduce((sum, type) => sum + countsByType[type], 0),
    [selectedTypes, countsByType],
  );

  const toggleRegion = (region: PhraseRegion): void => {
    setSelectedRegions((prev) =>
      prev.includes(region) ? prev.filter((r) => r !== region) : [...prev, region],
    );
  };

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
    if (!isAllRegions(selectedRegions)) {
      params.set('regions', normalizePhraseRegions(selectedRegions).join(','));
    }
    void navigate(`/oefenen/sessie?${params.toString()}`);
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader
        eyebrow={nl.pages.practice.eyebrow}
        title={nl.practice.title}
        subtitle={nl.practice.intro}
      />

      <fieldset className="flex flex-col gap-3">
        <legend className="t-eyebrow mb-2">{nl.practice.regionLegend}</legend>
        <div role="group" aria-label={nl.practice.regionLegend} className="flex flex-wrap gap-2">
          {PHRASE_REGIONS.map((region) => (
            <ToggleChip
              key={region}
              pressed={selectedRegions.includes(region)}
              onPressedChange={() => toggleRegion(region)}
              className="shrink-0"
            >
              {nl.practice.regionChipLabel(nl.phraseRegion[region].label, countsByRegion[region])}
            </ToggleChip>
          ))}
        </div>
        {isAllRegions(selectedRegions) ? (
          <p className="t-ui-sm text-text-muted">{nl.practice.regionAllHint}</p>
        ) : null}
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="t-eyebrow mb-2">{nl.practice.typeLegend}</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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

      <fieldset className="flex flex-col gap-3">
        <legend className="t-eyebrow mb-2">{nl.practice.countLegend}</legend>
        <SegmentedControl<CountOptionValue>
          label={nl.practice.countLegend}
          options={COUNT_OPTIONS}
          value={countOption}
          onChange={handleCountChange}
          className="w-full"
        />
      </fieldset>

      <div className="flex flex-col gap-3 pt-2">
        <p role="status" aria-live="polite" className="t-ui text-text-muted tabular-nums">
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
