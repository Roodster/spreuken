import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { completeDaily, createEmptyProgress, setKnown, toggleFavorite } from '@/domain/progress';
import { nl } from '@/i18n/nl';
import { expectNoAxeViolations } from '@/test/a11y';
import { makePhrases } from '@/test/factories';
import { renderWithProviders } from '@/test/renderWithProviders';
import { SettingsPage } from './SettingsPage';

describe('SettingsPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('displays progress stats, syncs theme changes, and resets progress via destructive dialog', async () => {
    const user = userEvent.setup();
    const list = makePhrases(4);
    const first = list[0];
    const second = list[1];
    expect(first).toBeDefined();
    expect(second).toBeDefined();
    if (!first || !second) {
      return;
    }

    let progress = createEmptyProgress();
    progress = setKnown(progress, first.id, true);
    progress = setKnown(progress, 'deleted-old-id', true); // ignored by countKnown
    progress = toggleFavorite(progress, second.id);
    progress = completeDaily(progress, '2026-06-14');
    progress = completeDaily(progress, '2026-06-15');

    const { container } = renderWithProviders(<SettingsPage phrasesList={list} />, {
      initialProgress: progress,
    });

    expect(await screen.findByText(nl.settings.knownOf(1, 4))).toBeInTheDocument();
    expect(screen.getByText(nl.settings.favorites(1))).toBeInTheDocument();
    expect(screen.getByText(nl.settings.longestStreak(2))).toBeInTheDocument();
    expect(screen.getByText(nl.settings.version(__APP_VERSION__))).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('radio', { name: nl.theme.dark }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(window.localStorage.getItem('spreuken:theme')).toBe('dark');

    // Open destructive reset dialog and confirm
    await user.click(screen.getByRole('button', { name: nl.settings.resetButton }));
    expect(screen.getByRole('dialog', { name: nl.settings.resetTitle })).toHaveAttribute('open');
    await user.click(screen.getByRole('button', { name: nl.settings.resetConfirm }));

    expect(await screen.findByText(nl.settings.knownOf(0, 4))).toBeInTheDocument();
    expect(screen.getByText(nl.settings.favorites(0))).toBeInTheDocument();
    expect(screen.getByText(nl.settings.longestStreak(0))).toBeInTheDocument();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(screen.getByText(nl.settings.resetSuccess)).toBeInTheDocument();
  });
});
