import type { ReactElement } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { RouteErrorBoundary } from '@/app/RouteErrorBoundary';
import { PageHeader } from '@/components/layout/PageHeader';
import { Ornament } from '@/components/ui/Ornament';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { Surface } from '@/components/ui/Surface';
import { phrases as bundledPhrases } from '@/content/loadPhrases';
import type { Phrase } from '@/domain/phrase';
import { countKnown, type ThemePreference } from '@/domain/progress';
import { useProgress } from '@/features/progress/useProgress';
import { useTheme } from '@/features/theme/useTheme';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { nl } from '@/i18n/nl';

const THEME_OPTIONS = [
  {
    value: 'system',
    label: nl.theme.system,
    icon: <Monitor size={18} strokeWidth={1.5} aria-hidden="true" />,
  },
  {
    value: 'light',
    label: nl.theme.light,
    icon: <Sun size={18} strokeWidth={1.5} aria-hidden="true" />,
  },
  {
    value: 'dark',
    label: nl.theme.dark,
    icon: <Moon size={18} strokeWidth={1.5} aria-hidden="true" />,
  },
] as const;

export interface SettingsPageProps {
  readonly phrasesList?: readonly Phrase[];
}

export function SettingsPage({ phrasesList = bundledPhrases }: SettingsPageProps): ReactElement {
  useDocumentTitle(nl.settings.title);
  const { preference, setPreference } = useTheme();
  const { state, reload, setTheme } = useProgress();

  const handleThemeChange = (next: ThemePreference): void => {
    setPreference(next);
    setTheme(next);
  };

  if (state.status === 'error') {
    return <RouteErrorBoundary onRetry={reload} />;
  }

  const total = phrasesList.length;
  const knownCount = state.status === 'ready' ? countKnown(state.progress, phrasesList) : 0;
  const favoriteCount = state.status === 'ready' ? state.progress.favorites.length : 0;
  const longestStreak = state.status === 'ready' ? state.progress.streak.longest : 0;

  return (
    <div className="gap-f5 mx-auto flex max-w-2xl flex-col">
      <PageHeader eyebrow={nl.pages.settings.eyebrow} title={nl.settings.title} />

      <Surface variant="raised" className="gap-f3 p-f5 flex flex-col">
        <h2 className="t-heading text-ink">{nl.theme.heading}</h2>
        <SegmentedControl<ThemePreference>
          label={nl.theme.heading}
          options={THEME_OPTIONS}
          value={preference}
          onChange={handleThemeChange}
          className="w-full"
        />
      </Surface>

      <Ornament />

      <Surface variant="raised" className="gap-f4 p-f5 flex flex-col">
        <h2 className="t-heading text-ink">{nl.settings.progressHeading}</h2>

        {state.status === 'loading' ? (
          <div className="gap-f2 flex flex-col" aria-busy="true">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3 w-full" />
          </div>
        ) : (
          <>
            <ul className="gap-f2 flex flex-col">
              <li className="t-ui text-ink">{nl.settings.knownOf(knownCount, total)}</li>
              <li className="t-ui text-ink">{nl.settings.favorites(favoriteCount)}</li>
              <li className="t-ui text-ink">{nl.settings.longestStreak(longestStreak)}</li>
            </ul>

            <ProgressBar
              value={knownCount}
              max={total}
              label={nl.settings.progressHeading}
              valueText={nl.practice.progress(knownCount, total)}
            />
          </>
        )}
      </Surface>

      <Ornament />

      <Surface variant="raised" className="gap-f3 p-f5 flex flex-col">
        <h2 className="t-heading text-ink">{nl.settings.aboutHeading}</h2>
        <p className="t-ui text-ink">{nl.settings.aboutText}</p>
        <p className="t-ui-sm text-ink-muted">{nl.settings.version(__APP_VERSION__)}</p>
        <blockquote className="mt-f2 border-vein pl-f4 border-l-2">
          <p className="t-reading text-ink italic">“{nl.settings.quote}”</p>
          <footer className="t-ui-sm mt-f1 text-ink-muted">— {nl.settings.quoteSource}</footer>
        </blockquote>
      </Surface>
    </div>
  );
}

export default SettingsPage;
