# R04 — Screens, interactions and local progress

> **Before starting:** read `AGENTS.md` completely and follow its agent protocol (plan → wait for "go" → implement → verify → commit → stop).
> This document covers **only** R04. R01, R02 and R03 must be complete (`pnpm check` green).
> Visual language is defined in R03 — reuse its tokens, components and principles; do **not** invent new colours, fonts or one-off styles.
> **Where aesthetics and accessibility conflict, accessibility (WCAG 2.2 AA) wins.**

## 1. Goal

Turn the design system into the real app: **Today**, **Browse** (+ detail), **Practice** (setup → session → summary) and **Settings**, with progress
(known phrases, favourites, streak, theme) persisted locally behind a repository **port** so that R05 can swap in Firebase without touching UI code.
After R04 the app is fully usable without login, on phone and desktop.

## 2. Preconditions

- `pnpm check` green. `src/domain` (R02) and the design system + shell (R03) exist.

## 3. Out of scope

Authentication, Firebase, PWA/service worker, privacy page. (Placeholders only where stated.)

---

## 4. Requirements — data and state plumbing

### R04.1 Ports and schema (`src/data/`)

```ts
// src/data/ports.ts
export interface ProgressRepository {
  load(): Promise<Progress>;            // never rejects for "no data": resolves createEmptyProgress()
  save(progress: Progress): Promise<void>; // rejects on failure
}
```

- `src/data/progressSchema.ts`: Zod schema for `Progress` (R02.7) with defaults for missing fields and strict limits:
  `known`/`favorites` ≤ 5000 ids each matching `PHRASE_ID_PATTERN`; `seen` ≤ 5000 entries with valid date keys; `streak` integers ≥ 0, `longest ≥ current`; `theme ∈ system|light|dark`; `daily` null or a valid pin.
  Export `parseProgress(raw: unknown): { progress: Progress; wasValid: boolean }` — invalid input yields `createEmptyProgress()` and `wasValid: false` (never throws).
- `src/data/local/LocalProgressRepository.ts`: key `spreuken:progress:v1`; uses `safeStorage` (R03); corrupt JSON → empty progress (log a warning via the logger); `save` failures (quota, private mode) reject with a typed `StorageUnavailableError`.
- `src/data/memory/InMemoryProgressRepository.ts`: for tests and e2e; supports injecting an initial value and recording `save` calls; can be told to fail the next save/load.

### R04.2 Utilities (`src/lib/`)

- `debounce.ts`: `createDebouncedSaver<T>(save: (v: T) => Promise<void>, delayMs: number)` → `{ schedule(v), flush(): Promise<void>, cancel() }` (trailing edge; `flush` saves the latest pending value immediately).
- `seed.ts`: `createPracticeSeed(): string` using `crypto.getRandomValues` (8+ chars base-36). Impure by design; lives outside `domain`.
- `logger.ts`: minimal `logger.warn/error` wrapper (the only place `console` is used).
- `plural.ts` is **not** needed: counts/plurals live as small functions inside `nl.ts` (§R04.12).

### R04.3 Clock and today

- `src/features/clock/ClockProvider.tsx` + `useToday()` → current `dateKey` (R02 `toDateKey`). Clock is injectable (default `() => new Date()` set in `services.ts`).
- `dateKey` updates (a) by a timer firing shortly after the next **local** midnight (compute from `new Date(y, m, d + 1)`, so DST is handled), (b) when the tab becomes visible again, (c) on window `focus`. Timers are cleaned up. Tested with fake timers and an injected clock.

### R04.4 Progress provider (`src/features/progress/`)

- State: `{ status: 'loading' } | { status: 'error'; error: Error } | { status: 'ready'; progress: Progress; saveStatus: 'idle' | 'saving' | 'error' }`.
- Loads once on mount; `reload()` retries after an error. Actions (all built on R02 pure transitions): `setKnown(id, known)`, `toggleFavorite(id)`, `markSeen(id)` (uses `todayKey`), `completeDaily()` (uses `todayKey`), `setTheme(theme)`, `pinDaily(pin)`.
- Reducer is pure and exported (`progressReducer`), unit-tested without React.
- Persistence: debounced save (500 ms, trailing) after every state change; **flush** on `pagehide`, on `visibilitychange` → hidden, and on unmount. A failed save sets `saveStatus: 'error'`, shows a toast "Opslaan is niet gelukt. Je voortgang staat nog wel op dit scherm." and retries on the next change.
- `useProgress()` throws a clear error outside the provider. Provide narrow selector hooks to avoid unnecessary re-renders where it matters (e.g. `useIsKnown(id)`, `useIsFavorite(id)`).

### R04.5 Composition root and providers (`src/app/`)

- `services.ts`: `createServices(env): Services` where `Services = { clock: Clock; createProgressRepository(): ProgressRepository }`. For `VITE_BACKEND=local` return `LocalProgressRepository`. (`firebase` is added in R05; for now throw a clear "not available yet" error for it.)
- `Providers.tsx`: `ThemeProvider` → `ClockProvider` → `ProgressProvider` → `ToastProvider`. Services are passed in as props, so tests inject fakes.
- `ThemeProgressSync` (small component): once progress is ready, apply `progress.settings.theme` to `ThemeProvider` **one time**; afterwards, user changes call both `ThemeProvider.setPreference` and `progress.setTheme`. No sync loops.
- `src/test/renderWithProviders.tsx`: renders UI inside a memory router + all providers with an injected fixed clock and an `InMemoryProgressRepository`; returns the repository and helpers to advance the clock.

### R04.6 Cross-cutting interaction patterns

1. **Loading / empty / error:** every async or data-driven view shows a `Skeleton`, an `EmptyState`, or an error panel (`nl.errors.title`, retry button) — never a blank screen.
2. **Route focus management:** after each client-side navigation (not the initial load), focus moves to the page `<h1>` (`tabIndex={-1}`), and `document.title` updates. Implemented as a reusable `useRouteFocus` hook.
3. **Scroll:** new routes start at top; Browse restores its scroll position on back navigation (use the router's scroll restoration, verified in the installed version).
4. **Page entrance:** restrained fade + 8 px rise (`--dur-fade`) when a route mounts; optionally use View Transitions **only if** the installed router documents it; fully disabled under reduced motion.
5. **Route error boundary:** each lazy route has an `errorElement` with the shared error panel.
6. **Keyboard:** all functionality works by keyboard. Shortcuts use non-character keys only (arrow keys) and are advertised with `aria-keyshortcuts`; they never fire while focus is in a text field or dialog.
7. **Code splitting:** Today stays in the main chunk; Browse, Detail, Practice and Settings are lazy chunks. Report the build sizes.

---

## 5. Requirements — screens

All text from `nl.ts` (§R04.12). All spacing from the Fibonacci tokens. Mobile first; desktop rules per screen.

### R04.7 Today — `/` (`src/features/today/`)

**Layout.** *Mobile:* `PageHeader` (eyebrow = today's date via `Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' })`, uppercased by CSS; H1 "Vandaag"), compact `TallyStreak` aligned right, then the **arch** `PhraseCard` (focal point, generous space above and below), then the action area.
*Desktop (≥ `lg`):* golden split `1.618fr 1fr`: left column = the card centred; right column = eyebrow/H1/`Ornament`, streak, actions, "Meer oefenen" link — the column is vertically centred against the card (contrapposto: card high, text low).

**Behaviour.**
1. The phrase is the **pinned daily pick**: if `progress.daily?.dateKey === today` and that phrase still exists, use it; otherwise compute `getDailyPhrase(phrases, today)` and pin it **once** (guard against effect loops and StrictMode double-invoke).
2. The card starts on the front. Flipping to the back for the **first time that day** (`streak.lastDay !== today`) calls `markSeen(id)` and `completeDaily()` exactly once. The new tally stroke is "carved" (see TallyStreak) and a polite status message says `streakExtended(n)`.
3. The action area is always laid out (reserved height, no layout shift) but is `inert` and visually hidden until the card has been flipped once. It then shows:
   - label "Kende je deze al?" and two toggle buttons — "Dit kende ik" / "Dit leer ik nog" — mutually exclusive, `aria-pressed`, selected = recess + check icon; they call `setKnown(id, true|false)`; initial state reflects stored progress;
   - a favourite `IconButton` (heart; filled and sanguine when active; `aria-pressed`; accessible name "Favoriet"; a quick 120 ms scale pulse).
4. Below the actions: the line "Morgen een nieuwe spreuk." and a ghost `Button` "Meer oefenen" linking to `/oefenen`.
5. **Day rollover while open:** when `useToday()` changes, the card resets to the front and cross-fades to the new phrase; a polite status says "Een nieuwe spreuk voor vandaag." Pinning applies again.
6. States: skeleton arch while progress loads; error panel on load failure; `EmptyState` if the phrase list is empty (should not happen; handle anyway).

**`TallyStreak` component** (`src/components/ui/TallyStreak.tsx`, props `days: number`, `animateNew?: boolean`): hand-cut tally marks in SVG — groups of five (four vertical strokes and one diagonal), at most three groups (15 days) drawn,
beyond that only the numeral is shown; strokes are sanguine with an incised look (a 1 px highlight offset to the bottom-right, consistent with the light source). The newest stroke draws in via `stroke-dashoffset` (≈ 500 ms) only when `days` increases while mounted.
Decorative SVG is `aria-hidden`; a visible numeral in `t-heading` plus visually hidden text `nl.streak.days(n)` carries the meaning; `days === 0` shows "Begin vandaag je reeks".

### R04.8 Browse — `/alle` and detail `/alle/:id` (`src/features/browse/`)

**List page.**
- `PageHeader`: eyebrow `browse.total(count)` ("12 spreuken"), H1 "Alle spreuken".
- **Sticky toolbar** (`--z-sticky`, marble ground, bottom vein line, top offset respects safe area): a `TextField` of `type="search"` (label visually hidden but present, placeholder "Zoeken…", clear button, `enterKeyHint="search"`), then a horizontally scrollable row of `ToggleChip`s: the three type chips (plural labels) and a "Favorieten" chip (heart icon).
- **URL is the state:** `q`, `types` (comma-separated `PhraseType`s) and `fav=1` live in the query string via `useSearchParams`. Typing is debounced ≈ 200 ms and uses `replace` (no history spam). Invalid values are ignored defensively. Reloading or sharing the URL reproduces the view.
- Results = `filterPhrases(phrases, { query, types })` further restricted to favourites when `fav=1`. A polite live region announces `browse.results(n)`.
- **Rows:** `<ul>` of `<li>` each containing one `<Link>` styled as a relief-sm block (min height 64): phrase in `t-reading`, `Keystone` with type, and indicators — known (check icon) and favourite (filled heart) — each with visually hidden text. Hover/focus grow the shadow (relief-md); active presses into recess. Rows use `content-visibility: auto`.
- Empty result → `EmptyState` ("Niets gevonden") with a "Filters wissen" action.
- 1000+ phrases must scroll smoothly (verify with the DevTools performance panel on a throttled CPU; report).

**Detail page** `/alle/:id`:
- Back link "Alle spreuken" that **preserves the query string** of the list.
- `PhraseCard` in `block` shape starting on the front; first flip calls `markSeen(id)` (not `completeDaily`).
- Same `PhraseActions` component as Today (known/learning toggles + favourite) — extract it into `src/features/phrase/PhraseActions.tsx` and reuse.
- **Previous / Next** buttons (chevron icons) navigating within the *currently filtered, sorted* list (derived from the preserved query string); disabled at the ends; Left/Right arrow keys do the same when focus is not in a field (`aria-keyshortcuts`). Navigating resets the card to the front.
- Unknown id → `EmptyState` "Deze spreuk bestaat niet" with a link back.

### R04.9 Practice — setup `/oefenen`, session `/oefenen/sessie`, summary (`src/features/practice/`)

**Setup.**
- H1 "Oefenen", line "Kies wat je wilt oefenen."
- Fieldset "Soort": three **`TypeTile`s** (checkbox semantics, ≥ 88 px tall, `relief-md`): plural type label (`t-heading`) + "{n} beschikbaar" (`t-ui-sm`); selected = recess + check icon + lapis edge accent. **Default: all three selected.**
- Fieldset "Aantal": `SegmentedControl` with 5, 10, 20, Alle (R02 `PracticeCount`). Default 10.
- A polite summary line: "{k} kaarten uit {s} soorten" where `k = min(count, pool)` and `s` = selected types; if `pool` is smaller than the chosen count the line says so ("alle {pool} beschikbare spreuken").
- Primary `Button` (lg, full width) "Start oefenen"; **disabled** with helper text "Kies minstens één soort." (`aria-describedby`) when no type is selected. Only this one primary action is shown.
- Start → `navigate('/oefenen/sessie?types=…&count=…&seed=…')` using `createPracticeSeed()`.

**Session.**
- Settings come from `parsePracticeSettings(searchParams)`; invalid → redirect to `/oefenen` with a toast "Die oefensessie kon niet worden geopend."
- Phrases = `selectPracticePhrases(phrases, settings)`. If `location.state.retryIds` exists (retry of missed cards), use exactly those phrases, ordered with `shuffle(…, createRng(hashStringToSeed(seed)))`. (A reload keeps `location.state` and the same order.)
- Pure reducer `practiceReducer` in `practiceReducer.ts` (no React): state `{ index, answers: Record<string, boolean>, flipped }`; actions `flip`, `answer(known)`, `restart`; helpers `isFinished(state, total)` and `buildSummary(phrases, answers)`. Unit-tested.
- **UI:** top row: `IconButton` ✕ "Stoppen" (opens a confirm `Dialog` if at least one answer was given: "Stoppen met oefenen?" / "Je antwoorden tot nu toe blijven bewaard." / "Doorgaan" · "Stoppen"), the chiselled `ProgressBar` and the text "{current} van {total}". Below: the `block` `PhraseCard` (large), then — **reserved space, shown only after flipping** — two equal large buttons: "Wist ik niet" (secondary) and "Wist ik" (primary).
- **Keyboard:** the card's flip button handles Space/Enter; once flipped, ← = "Wist ik niet", → = "Wist ik" (`aria-keyshortcuts`; hint line "← wist ik niet · → wist ik" shown only on fine-pointer devices).
- On answer: `setKnown(id, known)` + `markSeen(id)`; the current card exits (translateX −24 px + fade, `--dur-fade`), the next rises in (13 px, `--dur-rise`); **focus moves to the new card's flip button**; the progress bar advances with `transform: scaleX` (origin left). Reduced motion: instant swap.
- Session position is not persisted (reload restarts from card 1 with the same order); answers already given are already saved.

**Summary** (when finished):
- H1 "Klaar!", then "Je kende {k} van de {n}." with large numerals and a `ProgressBar` (value `k/n`) — the block is being carved free; line "Het beeld komt langzaam tevoorschijn."; if all known: "Alles gekend. Een meesterwerk." (a single gold `Ornament` flourish; no confetti).
- If any missed: heading "Nog te leren" and a list of the missed phrases linking to their detail pages (`/alle/:id`); primary `Button` "Oefen de gemiste opnieuw" (navigates to a new session URL with `state.retryIds` and a fresh seed).
- Secondary `Button` "Nieuwe ronde" → `/oefenen`; ghost "Terug naar vandaag" → `/`. (Only one primary action at a time.)

### R04.10 Settings — `/instellingen` (`src/features/settings/`)

Sections as `Surface`s separated by `Ornament`s:
1. **Weergave:** `SegmentedControl` Systeem / Licht / Donker (with `Monitor`/`Sun`/`Moon` icons); changes apply immediately and persist (progress + localStorage mirror).
2. **Voortgang:** "Gekend: {k} van {n}" (use `countKnown`), "Favorieten: {f}", "Langste reeks: {l} dagen", plus a `ProgressBar` for known/total.
3. **Over Spreuken:** one sentence about the app, the app version (`__APP_VERSION__` injected via Vite `define` from `package.json`; also define it in the Vitest config; declare it in `vite-env.d.ts`), and the attributed quote in display italic:
   “Ik zag de engel in het marmer en beitelde tot ik hem bevrijd had.” — *toegeschreven aan Michelangelo*.
4. (R05 will add an Account section here; do not add placeholders.)

### R04.11 Motion choreography (summary; all disabled or reduced under `prefers-reduced-motion`)

| Moment | Motion | Duration |
|---|---|---|
| Route mount | fade + 8 px rise | `--dur-fade` |
| Today card entrance | rise 13 px, shadow expands; letters settle | `--dur-rise`, ≈ 700 ms |
| Flip | 3D rotation, lift, shadow softening, sheen | `--dur-flip` |
| Button/row/chip press | translateY 1 px + relief → recess | `--dur-press` |
| Chip select | check icon draws in | 120 ms |
| Favourite | scale 1 → 1.15 → 1, fill sanguine | 120 ms |
| Tally stroke | stroke-dashoffset draw | ≈ 500 ms |
| Practice card swap | exit −24 px + fade, enter +13 px rise | `--dur-fade` / `--dur-rise` |
| Progress advance | `scaleX` | `--dur-rise` |
| Dialog | rise + fade | `--dur-rise` |

Animate only `transform` and `opacity`. Every animated element must remain usable and readable at the end state when animations are disabled.

### R04.12 Dutch strings — extend `src/i18n/nl.ts` (exact copy)

```ts
today: {
  title: 'Vandaag',
  knowQuestion: 'Kende je deze al?',
  known: 'Dit kende ik',
  learning: 'Dit leer ik nog',
  favorite: 'Favoriet',
  tomorrow: 'Morgen een nieuwe spreuk.',
  newPhraseToday: 'Een nieuwe spreuk voor vandaag.',
  moreTraining: 'Meer oefenen',
  streakExtended: (days: number) => `Mooi: dag ${days} op rij.`,
},
streak: {
  none: 'Begin vandaag je reeks',
  days: (n: number) => (n === 1 ? '1 dag op rij' : `${n} dagen op rij`),
},
browse: {
  title: 'Alle spreuken',
  total: (n: number) => (n === 1 ? '1 spreuk' : `${n} spreuken`),
  searchLabel: 'Zoek in spreuken en betekenissen',
  searchPlaceholder: 'Zoeken…',
  clearSearch: 'Zoekopdracht wissen',
  filterGroup: 'Filter op soort',
  favoritesOnly: 'Favorieten',
  results: (n: number) => (n === 0 ? 'Geen resultaten' : n === 1 ? '1 resultaat' : `${n} resultaten`),
  emptyTitle: 'Niets gevonden',
  emptyText: 'Pas je zoekopdracht of filters aan.',
  clearFilters: 'Filters wissen',
  back: 'Alle spreuken',
  previous: 'Vorige',
  next: 'Volgende',
  notFoundTitle: 'Deze spreuk bestaat niet',
  knownBadge: 'Gekend',
  favoriteBadge: 'Favoriet',
},
practice: {
  title: 'Oefenen',
  intro: 'Kies wat je wilt oefenen.',
  typeLegend: 'Soort',
  countLegend: 'Aantal',
  countAll: 'Alle',
  available: (n: number) => `${n} beschikbaar`,
  summary: (cards: number, kinds: number) =>
    `${cards} ${cards === 1 ? 'kaart' : 'kaarten'} uit ${kinds} ${kinds === 1 ? 'soort' : 'soorten'}`,
  summaryAll: (pool: number) => `Alle ${pool} beschikbare spreuken`,
  start: 'Start oefenen',
  needType: 'Kies minstens één soort.',
  progress: (current: number, total: number) => `${current} van ${total}`,
  didNotKnow: 'Wist ik niet',
  didKnow: 'Wist ik',
  stop: 'Stoppen',
  stopTitle: 'Stoppen met oefenen?',
  stopText: 'Je antwoorden tot nu toe blijven bewaard.',
  continue: 'Doorgaan',
  shortcuts: '← wist ik niet · → wist ik',
  invalidSession: 'Die oefensessie kon niet worden geopend.',
  doneTitle: 'Klaar!',
  doneScore: (known: number, total: number) => `Je kende ${known} van de ${total}.`,
  doneFlavour: 'Het beeld komt langzaam tevoorschijn.',
  doneAll: 'Alles gekend. Een meesterwerk.',
  missedHeading: 'Nog te leren',
  retryMissed: 'Oefen de gemiste opnieuw',
  newRound: 'Nieuwe ronde',
  backToToday: 'Terug naar vandaag',
},
settings: {
  title: 'Instellingen',
  progressHeading: 'Voortgang',
  knownOf: (known: number, total: number) => `Gekend: ${known} van ${total}`,
  favorites: (n: number) => `Favorieten: ${n}`,
  longestStreak: (n: number) => `Langste reeks: ${n} ${n === 1 ? 'dag' : 'dagen'}`,
  aboutHeading: 'Over Spreuken',
  aboutText: 'Spreuken helpt je Nederlandse spreekwoorden, gezegden en uitdrukkingen te leren, elke dag een beetje.',
  version: (v: string) => `Versie ${v}`,
  quote: 'Ik zag de engel in het marmer en beitelde tot ik hem bevrijd had.',
  quoteSource: 'toegeschreven aan Michelangelo',
},
errors: {
  title: 'Er ging iets mis',
  text: 'Probeer het opnieuw. Blijft het misgaan, laad dan de pagina opnieuw.',
  saveFailed: 'Opslaan is niet gelukt. Je voortgang staat nog wel op dit scherm.',
},
```

(Fix any Dutch wording issue you notice, but keep tone: calm, warm, concise. Report changes.)

---

## 6. Tests required

Unit tests use factories (`makePhrases`), an injected clock and `InMemoryProgressRepository` — never the real dataset.

**Unit**
- `progressSchema` (defaults, each limit, corrupt input → empty + `wasValid: false`), `LocalProgressRepository` (round trip, corrupt JSON, throwing storage), `createDebouncedSaver` (fake timers: trailing, flush, cancel), `progressReducer`, `practiceReducer`/`buildSummary`, `createPracticeSeed` (shape/entropy sanity), `nl` helper functions (singular/plural edge cases 0, 1, 2).
- `useToday` with fake timers: rollover at local midnight, visibility change, DST-change day, cleanup.

**Component (Testing Library, `userEvent`, axe)**
- `ProgressProvider`: loading → ready; error → reload; actions persist after debounce; flush on `pagehide`/visibility hidden; save failure shows toast and retries.
- Today: pins exactly once; first flip completes daily and streak exactly once; second flip same day does not; known/learning mutually exclusive and persisted; favourite toggle; actions inert before first flip; rollover to a new day resets card.
- Browse: URL ↔ filters (typing, chips, favourites), counts live region, empty state, row indicators, keyboard operation. Detail: preserved query on back link, prev/next at list ends, unknown id.
- Practice setup: default selection, min-one-type validation, summary line (pool smaller than count), start navigates with a valid URL. Session: full flow incl. keyboard shortcuts, stop dialog, invalid params redirect, retry-missed order and contents. Summary: all-known vs missed variants.
- Settings: theme change syncs with progress and `data-theme`; stats from progress.
- `TallyStreak`: counts, grouping of five, cap at three groups, accessible text.
- Route focus management hook: focus lands on `<h1>` after navigation but **not** on first load.
- Add `axe` checks to every screen test; contrast is covered by the R03 token test.

**End-to-end** (Playwright; production build with `VITE_BACKEND=local`; desktop Chromium + mobile Chromium + mobile WebKit)
- Journey A: Today → flip → mark known → favourite → reload → state persists.
- Journey B: Browse → search → type filter → open detail → favourite → back keeps filters → reload keeps URL state.
- Journey C: Practice → setup defaults → session via keyboard only → summary → retry missed.
- Journey D: Settings → switch theme → reload → theme persists, no flash.
- Axe scan (`@axe-core/playwright`, add as a dev dependency) on every route in **light and dark** (emulate colour scheme) and with reduced motion on.
- Assertions on layout: no horizontal scroll at 320 px; bottom bar on mobile, rail on desktop.

## 7. Acceptance criteria (run and report; the human verifies the experiential items)

1. `pnpm check` and `pnpm e2e` pass; `pnpm test:coverage` still meets thresholds; report main and lazy chunk sizes (gzipped).
2. **Human — Today:** the card rises and its lettering settles; the flip feels weighty (lift, shadow stays bottom-right); the tally mark is cut on the first flip of the day; known/favourite persist after reload; closing and reopening the tab on the same day shows the same phrase.
3. **Human — Browse:** search is instant and forgiving (type "kat" finds "De kat uit de boom kijken"; "ë"-less searches still match); filters persist in the URL; opening a phrase and going back keeps filters and scroll position.
4. **Human — Practice:** choose two types and 5 cards; keyboard-only run works; stop dialog appears; summary lists missed cards; retry-missed works; answers show up in Settings stats.
5. **Human — Settings:** theme switch is instant, persists, no flash on reload; the quote is typeset beautifully.
6. **Human — Desktop (≥ 1024 px):** side rail; Today shows the golden-section split with the card and text balanced; nothing feels stretched or empty.
7. **Human — real phone (`pnpm dev --host`):** one-handed use is comfortable (bottom bar, large answer buttons); safe areas respected; keyboard doesn't cover the search field's results badly; no accidental zoom when focusing inputs (16 px inputs).
8. **Human — midnight test:** change the device clock past midnight (or use the DevTools clock override) with the app open → a new phrase appears with the polite status message.
9. **Human — reduced motion & dark mode:** every screen reviewed in both; nothing relies on motion or colour alone.
10. Offline-agnostic: the app still works with the network disabled once loaded (it has no network dependency yet); no console errors or warnings in dev and prod builds.

## 8. Final report

Files created, test counts and coverage, chunk sizes, performance notes for the 1000-phrase list, Dutch copy changes, deviations with reasons, and any visual details you think deserve the human's judgement.
