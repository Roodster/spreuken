import type { ReactElement } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { Surface } from '@/components/ui/Surface';
import { ToggleChip } from '@/components/ui/ToggleChip';
import { PHRASE_REGIONS, type Phrase, type PhraseRegion } from '@/domain/phrase';
import { filterPhrasesByRegions, isAllRegions } from '@/domain/progress';
import { useProgress } from '@/features/progress/useProgress';
import { nl } from '@/i18n/nl';

export interface DailyRegionsSectionProps {
  readonly phrasesList: readonly Phrase[];
}

function countPhrasesByRegion(phrases: readonly Phrase[]): Readonly<Record<PhraseRegion, number>> {
  const counts: Record<PhraseRegion, number> = { nl: 0, be: 0 };
  for (const phrase of phrases) {
    counts[phrase.region] += 1;
  }
  return counts;
}

export function DailyRegionsSection({ phrasesList }: DailyRegionsSectionProps): ReactElement {
  const { state, setDailyRegions } = useProgress();
  const countsByRegion = countPhrasesByRegion(phrasesList);

  const renderBody = (): ReactElement => {
    if (state.status === 'loading') {
      return (
        <div className="flex flex-col gap-2" aria-busy="true">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-4 w-56" />
        </div>
      );
    }

    if (state.status === 'error') {
      return <p className="t-ui text-text-muted">{nl.errors.text}</p>;
    }

    const activeRegions = state.progress.settings.dailyRegions;
    const activeCount = filterPhrasesByRegions(phrasesList, activeRegions).length;

    const handleToggle = (region: PhraseRegion): void => {
      const nextRegions = activeRegions.includes(region)
        ? activeRegions.filter((entry) => entry !== region)
        : [...activeRegions, region];
      setDailyRegions(nextRegions);
    };

    const singleSelected = !isAllRegions(activeRegions) ? activeRegions[0] : undefined;
    const summaryText = singleSelected
      ? nl.settings.dailyRegionsSummarySelected(
          nl.phraseRegion[singleSelected].label,
          activeCount,
          phrasesList.length,
        )
      : nl.settings.dailyRegionsSummaryAll(activeCount);

    return (
      <>
        <div
          role="group"
          aria-label={nl.settings.dailyRegionsGroup}
          className="flex flex-wrap gap-2"
        >
          {PHRASE_REGIONS.map((region) => (
            <ToggleChip
              key={region}
              pressed={activeRegions.includes(region)}
              onPressedChange={() => handleToggle(region)}
              className="shrink-0"
            >
              {nl.settings.dailyRegionsChipLabel(
                nl.phraseRegion[region].label,
                countsByRegion[region],
              )}
            </ToggleChip>
          ))}
        </div>

        <p role="status" aria-live="polite" className="t-ui-sm text-text-muted tabular-nums">
          {summaryText}
        </p>
      </>
    );
  };

  return (
    <Surface variant="elevated" className="rounded-card flex flex-col gap-4 p-6">
      <h2 className="t-heading text-text">{nl.settings.dailyRegionsHeading}</h2>
      <p className="t-ui text-text-muted">{nl.settings.dailyRegionsDescription}</p>
      {renderBody()}
    </Surface>
  );
}
