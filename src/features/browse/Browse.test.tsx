import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InMemoryAuthService } from '@/data/memory/InMemoryAuthService';
import { InMemoryRemoteProgressRepository } from '@/data/memory/InMemoryRemoteProgressRepository';
import { createEmptyProgress, setDailyTypes, setKnown, toggleFavorite } from '@/domain/progress';
import { nl } from '@/i18n/nl';
import { expectNoAxeViolations } from '@/test/a11y';
import { makePhrase } from '@/test/factories';
import { renderWithProviders } from '@/test/renderWithProviders';
import { BrowsePage } from './BrowsePage';
import { PhraseDetailPage } from './PhraseDetailPage';

const TEST_PHRASES = [
  makePhrase({
    id: 'al-doende',
    text: 'Al doende leert men',
    type: 'proverb',
    meaning: 'Je leert door het te doen.',
  }),
  makePhrase({
    id: 'kat-boom',
    text: 'De kat uit de boom kijken',
    type: 'idiom',
    meaning: 'Eerst rustig afwachten.',
  }),
  makePhrase({
    id: 'gek-deur',
    text: 'Zo gek als een deur',
    type: 'saying',
    meaning: 'Heel erg eigenzinnig.',
  }),
];

describe('BrowsePage and PhraseDetailPage', () => {
  afterEach(() => {
    vi.useRealTimers();
  });
  it('filters by query, type chips, and favorites with live result count and empty reset', async () => {
    const user = userEvent.setup();
    let progress = createEmptyProgress();
    progress = setKnown(progress, 'kat-boom', true);
    progress = toggleFavorite(progress, 'kat-boom');

    const { container } = renderWithProviders(null, {
      initialEntries: ['/alle'],
      initialProgress: progress,
      routes: [
        { path: '/alle', element: <BrowsePage phrasesList={TEST_PHRASES} /> },
        { path: '/alle/:id', element: <PhraseDetailPage phrasesList={TEST_PHRASES} /> },
      ],
    });

    expect(await screen.findByText(nl.browse.results(3))).toBeInTheDocument();
    expect(screen.getByText(nl.browse.knownBadge)).toBeInTheDocument();
    expect(screen.getByText(nl.browse.favoriteBadge)).toBeInTheDocument();
    await expectNoAxeViolations(container);

    // Search for "kat"
    const search = screen.getByRole('searchbox', { name: nl.browse.searchLabel });
    await user.type(search, 'kat');
    expect(screen.getByText(nl.browse.results(1))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /De kat uit de boom kijken/i })).toBeInTheDocument();

    // Filter to proverb while searching "kat" -> empty state
    await user.click(screen.getByRole('button', { name: nl.phraseType.proverb.plural }));
    expect(screen.getByRole('heading', { name: nl.browse.emptyTitle })).toBeInTheDocument();

    // Clear filters brings all 3 back
    await user.click(screen.getByRole('button', { name: nl.browse.clearFilters }));
    expect(screen.getByText(nl.browse.results(3))).toBeInTheDocument();

    // Filter to favorites only
    await user.click(screen.getByRole('button', { name: nl.browse.favoritesOnly }));
    expect(screen.getByText(nl.browse.results(1))).toBeInTheDocument();
  });

  it('preserves query on back link, supports prev/next navigation and handles unknown id', async () => {
    const user = userEvent.setup();

    const { container } = renderWithProviders(null, {
      initialEntries: ['/alle/al-doende?types=proverb,idiom'],
      routes: [
        { path: '/alle', element: <BrowsePage phrasesList={TEST_PHRASES} /> },
        { path: '/alle/:id', element: <PhraseDetailPage phrasesList={TEST_PHRASES} /> },
      ],
    });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Al doende leert men' }),
    ).toBeInTheDocument();
    await expectNoAxeViolations(container);

    const prevBtn = screen.getByRole('button', { name: nl.browse.previous });
    const nextBtn = screen.getByRole('button', { name: nl.browse.next });
    expect(prevBtn).toBeDisabled();
    expect(nextBtn).toBeEnabled();

    await user.click(nextBtn);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'De kat uit de boom kijken' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nl.browse.next })).toBeDisabled();

    // Back link preserves ?types=proverb,idiom
    await user.click(screen.getByRole('link', { name: nl.browse.back }));
    expect(await screen.findByText(nl.browse.results(2))).toBeInTheDocument();
  });

  it('keeps type filter active when clicked before search debounce finishes', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    renderWithProviders(null, {
      initialEntries: ['/alle'],
      routes: [{ path: '/alle', element: <BrowsePage phrasesList={TEST_PHRASES} /> }],
    });

    const search = await screen.findByRole('searchbox', { name: nl.browse.searchLabel });
    await user.type(search, 'kat');

    const idiomChip = screen.getByRole('button', { name: nl.phraseType.idiom.plural });
    await user.click(idiomChip);
    expect(idiomChip).toHaveAttribute('aria-pressed', 'true');

    // Advance past the 200ms search debounce window to ensure no stale timer clobbers the type filter
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(idiomChip).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(nl.browse.results(1))).toBeInTheDocument();
  });

  it('still shows all phrase types by default even when dailyTypes is restricted (guest or signed-in)', async () => {
    const { unmount } = renderWithProviders(null, {
      initialEntries: ['/alle'],
      initialProgress: setDailyTypes(createEmptyProgress(), ['saying']),
      routes: [{ path: '/alle', element: <BrowsePage phrasesList={TEST_PHRASES} /> }],
    });

    expect(await screen.findByText(nl.browse.results(3))).toBeInTheDocument();
    unmount();

    const user = { uid: 'u-browse-reg', email: 'browse@voorbeeld.nl', displayName: null };
    const authService = new InMemoryAuthService({ initialUser: user });
    const remoteRepository = new InMemoryRemoteProgressRepository({
      [user.uid]: setDailyTypes(createEmptyProgress(), ['saying']),
    });

    renderWithProviders(null, {
      initialEntries: ['/alle'],
      authService,
      remoteRepository,
      routes: [{ path: '/alle', element: <BrowsePage phrasesList={TEST_PHRASES} /> }],
    });

    expect(await screen.findByText(nl.browse.results(3))).toBeInTheDocument();
  });

  it('shows EmptyState on unknown phrase id', async () => {
    const { container } = renderWithProviders(null, {
      initialEntries: ['/alle/bestaat-niet'],
      routes: [
        { path: '/alle', element: <BrowsePage phrasesList={TEST_PHRASES} /> },
        { path: '/alle/:id', element: <PhraseDetailPage phrasesList={TEST_PHRASES} /> },
      ],
    });

    expect(
      await screen.findByRole('heading', { level: 2, name: nl.browse.notFoundTitle }),
    ).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('filters by Nederlands/Vlaams region chips, renders RegionBadge, and carries ?regions= into detail navigation', async () => {
    const user = userEvent.setup();
    const mixed = [
      makePhrase({
        id: 'nl-a',
        text: 'Aap uit de mouw',
        type: 'idiom',
        region: 'nl',
      }),
      makePhrase({
        id: 'be-a',
        text: 'Buiten categorie',
        type: 'saying',
        region: 'be',
      }),
      makePhrase({
        id: 'be-b',
        text: 'Goesting is koop',
        type: 'proverb',
        region: 'be',
      }),
    ];

    const { container } = renderWithProviders(null, {
      initialEntries: ['/alle'],
      routes: [
        { path: '/alle', element: <BrowsePage phrasesList={mixed} /> },
        { path: '/alle/:id', element: <PhraseDetailPage phrasesList={mixed} /> },
      ],
    });

    expect(await screen.findByText(nl.browse.results(3))).toBeInTheDocument();
    const nlChip = screen.getByRole('button', { name: nl.phraseRegion.nl.label });
    const beChip = screen.getByRole('button', { name: nl.phraseRegion.be.label });
    expect(nlChip).toHaveAttribute('aria-pressed', 'false');
    expect(beChip).toHaveAttribute('aria-pressed', 'false');
    await expectNoAxeViolations(container);

    // Filter to Vlaams only
    await user.click(beChip);
    expect(beChip).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(nl.browse.results(2))).toBeInTheDocument();
    expect(screen.queryByText('Aap uit de mouw')).not.toBeInTheDocument();

    // Open first Flemish phrase -> next button stays within ?regions=be, back restores filtered list
    await user.click(screen.getByRole('link', { name: /Buiten categorie/i }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Buiten categorie' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nl.browse.previous })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: nl.browse.next }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Goesting is koop' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: nl.browse.next })).toBeDisabled();

    await user.click(screen.getByRole('link', { name: nl.browse.back }));
    expect(await screen.findByText(nl.browse.results(2))).toBeInTheDocument();

    // Deselect Vlaams -> all phrases return
    await user.click(screen.getByRole('button', { name: nl.phraseRegion.be.label }));
    expect(screen.getByText(nl.browse.results(3))).toBeInTheDocument();
  });
});
