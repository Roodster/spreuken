import { useState, type ReactElement } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';
import { Surface } from '@/components/ui/Surface';
import { ToggleChip } from '@/components/ui/ToggleChip';
import { PHRASE_TYPES, type Phrase, type PhraseType } from '@/domain/phrase';
import { filterPhrasesByTypes } from '@/domain/progress';
import { useAuth } from '@/features/auth/useAuth';
import { useProgress } from '@/features/progress/useProgress';
import { nl } from '@/i18n/nl';

export interface DailyTypesSectionProps {
  readonly phrasesList: readonly Phrase[];
}

function countPhrasesByType(phrases: readonly Phrase[]): Readonly<Record<PhraseType, number>> {
  const counts: Record<PhraseType, number> = { proverb: 0, saying: 0, idiom: 0 };
  for (const phrase of phrases) {
    counts[phrase.type] += 1;
  }
  return counts;
}

export function DailyTypesSection({ phrasesList }: DailyTypesSectionProps): ReactElement | null {
  const { state: authState } = useAuth();
  const { state, setDailyTypes } = useProgress();
  const [showMinOneWarning, setShowMinOneWarning] = useState(false);

  if (authState.status === 'disabled') {
    return null;
  }

  const countsByType = countPhrasesByType(phrasesList);

  const renderBody = (): ReactElement => {
    if (authState.status === 'loading') {
      return (
        <div className="flex flex-col gap-2" aria-busy="true">
          <Skeleton className="h-5 w-56" />
          <Skeleton className="h-11 w-full" />
        </div>
      );
    }

    if (authState.status === 'signed-out') {
      return <p className="t-ui text-text-muted">{nl.settings.dailyTypesAccountRequired}</p>;
    }

    if (state.status === 'loading') {
      return (
        <div className="flex flex-col gap-2" aria-busy="true">
          <Skeleton className="h-5 w-56" />
          <Skeleton className="h-11 w-full" />
        </div>
      );
    }

    if (state.status === 'error') {
      return <p className="t-ui text-text-muted">{nl.errors.text}</p>;
    }

    const activeTypes = state.progress.settings.dailyTypes;
    const activeCount = filterPhrasesByTypes(phrasesList, activeTypes).length;

    const handleToggle = (type: PhraseType): void => {
      const isSelected = activeTypes.includes(type);
      if (isSelected && activeTypes.length <= 1) {
        setShowMinOneWarning(true);
        return;
      }

      const nextTypes = isSelected
        ? activeTypes.filter((entry) => entry !== type)
        : [...activeTypes, type];
      setShowMinOneWarning(false);
      setDailyTypes(nextTypes);
    };

    return (
      <>
        <p className="t-ui text-text-muted">{nl.settings.dailyTypesDescription}</p>

        <div role="group" aria-label={nl.settings.dailyTypesGroup} className="flex flex-wrap gap-2">
          {PHRASE_TYPES.map((type) => (
            <ToggleChip
              key={type}
              pressed={activeTypes.includes(type)}
              onPressedChange={() => handleToggle(type)}
              className="shrink-0"
            >
              {nl.settings.dailyTypesChipLabel(nl.phraseType[type].plural, countsByType[type])}
            </ToggleChip>
          ))}
        </div>

        {showMinOneWarning ? (
          <p role="status" aria-live="polite" className="t-ui-sm text-danger">
            {nl.settings.dailyTypesMinOne}
          </p>
        ) : null}

        <p className="t-ui-sm text-text-muted tabular-nums">
          {nl.settings.dailyTypesCount(activeCount, phrasesList.length)}
        </p>
      </>
    );
  };

  return (
    <Surface variant="elevated" className="rounded-card flex flex-col gap-4 p-6">
      <h2 className="t-heading text-text">{nl.settings.dailyTypesHeading}</h2>
      {renderBody()}
    </Surface>
  );
}
