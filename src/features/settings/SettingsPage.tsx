import { useState, type ReactElement } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { Surface } from '@/components/ui/Surface';
import { phrases as bundledPhrases } from '@/content/loadPhrases';
import type { Phrase } from '@/domain/phrase';
import { countKnown, filterPhrasesByRegions, type ThemePreference } from '@/domain/progress';
import { AccountSection } from '@/features/auth/AccountSection';
import { useAuth } from '@/features/auth/useAuth';
import { useProgress } from '@/features/progress/useProgress';
import { useTheme } from '@/features/theme/useTheme';
import { useToast } from '@/features/toast/useToast';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { nl } from '@/i18n/nl';
import { DailyRegionsSection } from './DailyRegionsSection';
import { DailyTypesSection } from './DailyTypesSection';

const THEME_OPTIONS = [
  {
    value: 'system',
    label: nl.theme.system,
    icon: <Monitor size={18} strokeWidth={1.75} aria-hidden="true" />,
  },
  {
    value: 'light',
    label: nl.theme.light,
    icon: <Sun size={18} strokeWidth={1.75} aria-hidden="true" />,
  },
  {
    value: 'dark',
    label: nl.theme.dark,
    icon: <Moon size={18} strokeWidth={1.75} aria-hidden="true" />,
  },
] as const;

export interface SettingsPageProps {
  readonly phrasesList?: readonly Phrase[];
}

export function SettingsPage({ phrasesList = bundledPhrases }: SettingsPageProps): ReactElement {
  useDocumentTitle(nl.settings.title);
  const { preference, setPreference } = useTheme();
  const { state: authState } = useAuth();
  const { state, reload, setTheme, resetProgress } = useProgress();
  const { showToast } = useToast();
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const isSignedIn = authState.status === 'signed-in';

  const handleThemeChange = (next: ThemePreference): void => {
    setPreference(next);
    setTheme(next);
  };

  const handleConfirmReset = (): void => {
    resetProgress();
    setResetDialogOpen(false);
    showToast(nl.settings.resetSuccess, 'success');
  };

  const total = phrasesList.length;
  const regionFilteredPhrases =
    state.status === 'ready'
      ? filterPhrasesByRegions(phrasesList, state.progress.settings.dailyRegions)
      : phrasesList;
  const knownCount = state.status === 'ready' ? countKnown(state.progress, phrasesList) : 0;
  const favoriteCount = state.status === 'ready' ? state.progress.favorites.length : 0;
  const longestStreak = state.status === 'ready' ? state.progress.streak.longest : 0;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader eyebrow={nl.pages.settings.eyebrow} title={nl.settings.title} />

      <AccountSection />

      <Surface variant="elevated" className="rounded-card flex flex-col gap-4 p-6">
        <h2 className="t-heading text-text">{nl.theme.heading}</h2>
        <SegmentedControl<ThemePreference>
          label={nl.theme.heading}
          options={THEME_OPTIONS}
          value={preference}
          onChange={handleThemeChange}
          className="w-full"
        />
      </Surface>

      <DailyRegionsSection phrasesList={phrasesList} />

      <DailyTypesSection phrasesList={regionFilteredPhrases} />

      <Surface variant="elevated" className="rounded-card flex flex-col gap-4 p-6">
        <h2 className="t-heading text-text">{nl.settings.progressHeading}</h2>

        {state.status === 'loading' ? (
          <div className="flex flex-col gap-2" aria-busy="true">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-2 w-full" />
          </div>
        ) : state.status === 'error' ? (
          <div className="flex flex-col items-start gap-3">
            <StatusMessage tone="error" message={nl.errors.text} className="w-full" />
            <Button variant="secondary" onClick={reload}>
              {nl.common.retry}
            </Button>
          </div>
        ) : (
          <>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <li className="border-border bg-surface-sub rounded-lg border px-4 py-3">
                <p className="t-ui-sm text-text-muted tabular-nums">
                  {nl.settings.knownOf(knownCount, total)}
                </p>
              </li>
              <li className="border-border bg-surface-sub rounded-lg border px-4 py-3">
                <p className="t-ui-sm text-text-muted tabular-nums">
                  {nl.settings.favorites(favoriteCount)}
                </p>
              </li>
              <li className="border-border bg-surface-sub rounded-lg border px-4 py-3">
                <p className="t-ui-sm text-text-muted tabular-nums">
                  {nl.settings.longestStreak(longestStreak)}
                </p>
              </li>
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

      <Surface variant="elevated" className="rounded-card flex flex-col gap-3 p-6">
        <h2 className="t-heading text-text">{nl.settings.dataHeading}</h2>
        <p className="t-ui text-text-muted">
          {isSignedIn ? nl.settings.resetDescriptionSynced : nl.settings.resetDescription}
        </p>
        <div className="pt-1">
          <Button variant="secondary" onClick={() => setResetDialogOpen(true)}>
            {nl.settings.resetButton}
          </Button>
        </div>
      </Surface>

      <Surface variant="elevated" className="rounded-card flex flex-col gap-3 p-6">
        <h2 className="t-heading text-text">{nl.settings.aboutHeading}</h2>
        <p className="t-ui text-text-muted">{nl.settings.aboutText}</p>
        <p className="t-ui-sm text-text-muted">{nl.settings.version(__APP_VERSION__)}</p>
      </Surface>

      <Dialog
        open={resetDialogOpen}
        onClose={() => setResetDialogOpen(false)}
        title={nl.settings.resetTitle}
        destructive
      >
        <p className="t-ui text-text-muted">
          {isSignedIn ? nl.settings.resetConfirmTextSynced : nl.settings.resetConfirmText}
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setResetDialogOpen(false)}>
            {nl.common.cancel}
          </Button>
          <Button variant="danger" onClick={handleConfirmReset}>
            {nl.settings.resetConfirm}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

export default SettingsPage;
