# R07 — Daily Expression Type Preferences (Settings & Per-Account Sync)

> **Before starting:** read `AGENTS.md` completely and follow its agent protocol (plan → wait for "go" → implement → verify → commit → stop).
> This document covers **only** R07. R01–R06 must be complete (`pnpm check` and `pnpm e2e` green).
> Visual language is defined in R03b ("Helder") — reuse its semantic tokens, typography roles, elevation, and UI primitives (`Surface`, `ToggleChip`, `StatusMessage`, `Skeleton`); do **not** invent new colours, fonts, or one-off styles.
> **Where aesthetics and accessibility conflict, accessibility (WCAG 2.2 AA) wins.**

## 1. Goal

Allow users to choose in **Settings (`/instellingen`)** which Dutch expression types — **spreekwoorden** (`proverb`), **gezegden** (`saying`), and/or **uitdrukkingen** (`idiom`) — they want to receive **on a daily basis** on the **Today (`/`)** screen (including the Daily History navigator). Store this preference inside `Progress.settings` so it persists locally for guests and synchronises automatically per account in Cloud Firestore (`users/{uid}`) alongside known phrases, favourites, streak, and theme.

## 2. Preconditions

- `pnpm check` and `pnpm e2e` are green.
- R04b (`DailyNavigator`, `resolvePhraseForDate`), R05 (`AuthProvider`), and R06 (`SyncedProgressRepository`, `FirestoreProgressRepository`, `firestore.rules`, `mergeProgress`) are in place.

## 3. Out of scope

- Changing **Browse (`/alle`)** — Browse intentionally continues to display all phrases by default and lets users filter interactively via its toolbar chips and URL query parameters.
- Changing **Practice (`/oefenen`)** — Practice keeps its own independent per-session type selection (`TypeTile`s) and round count (`settings.practiceCount`).
- Changing the deterministic daily hashing algorithm (`DAILY_SEED`, `getDailyPhrase`) or altering existing phrase IDs.
- PWA manifest, service worker, or install prompt (R08).

---

## 4. Product & UX rules

1. **Daily-only scope:** `settings.dailyTypes` controls **strictly** which phrase types appear on the **Today (`/`)** screen (today's daily card and past days stepped through via `DailyNavigator`). Browse (`/alle`) and Practice (`/oefenen`) remain completely unaffected.
2. **Default = all three types:** New users and migrated accounts start with all three types enabled: `['proverb', 'saying', 'idiom']`.
3. **Minimum-1 invariant:** At least one expression type must always remain enabled. Attempting to deselect the last active type keeps it selected and displays a polite, accessible inline hint (`"Kies minstens één soort voor je dagelijkse spreuk."`).
4. **Immediate effect & safe re-pinning on Today (`/`):**
   - If the user has a pinned phrase for today (`progress.daily`) whose `type` is still included in `settings.dailyTypes`, keep that pinned phrase unchanged.
   - If the user disables the type of today's pinned phrase in Settings, visiting Today (`/`) immediately resolves today's deterministic phrase from the newly active `dailyTypes` pool (`filterPhrasesByTypes(phrases, dailyTypes)`) and updates today's pin cleanly without breaking or re-triggering today's completed streak.
   - If the user already completed today's daily card (`streak.lastDay === todayKey`), changing `dailyTypes` never decrements or double-counts the streak.
5. **Deterministic Daily History (`R04b`):** Stepping backward/forward through past days resolves each date deterministically via `getDailyPhrase(activeDailyPool, viewedDateKey)`, so past days shown in history always match the user's chosen daily expression types.
6. **Stored per account & synced across devices:**
   - Saved inside `Progress.settings.dailyTypes`, so guest users persist it in `localStorage` (`spreuken:progress:v1`) and signed-in users sync it automatically in their single `users/{uid}` Firestore document via R06's `SyncedProgressRepository`.
   - Changing `dailyTypes` updates `progress.updatedAt` (using the injected `Clock`), so multi-device merges (`mergeProgress`) resolve settings deterministically by the most recent `updatedAt`.
   - Resetting learning progress (`Voortgang wissen` in Settings) preserves `settings.dailyTypes` alongside `settings.theme` and `settings.practiceCount`.
7. **Lossless backwards compatibility:** Existing local or Firestore `schemaVersion: 2` (and legacy `schemaVersion: 1`) documents that do not yet contain `settings.dailyTypes` automatically default to `['proverb', 'saying', 'idiom']` during `parseProgress`, with zero data loss and zero forced schema wipe.

---

## 5. Requirements

### R07.1 Pure domain logic (`src/domain/progress.ts`, `src/domain/dailyNavigation.ts`, `src/domain/progressMerge.ts`)

All code in `src/domain/` must stay 100% pure (no React, no Firebase, no DOM, no uninjected `new Date()`/`Date.now()`, relative imports only, explicit return types and JSDoc on exported functions, ≥ 90% coverage).

#### Extend `src/domain/progress.ts`

```ts
export const ALL_PHRASE_TYPES: readonly PhraseType[] = PHRASE_TYPES;

export interface ProgressSettings {
  readonly theme: ThemePreference;
  readonly practiceCount: PracticeCount;
  readonly dailyTypes: readonly PhraseType[];
}
```

Add/update pure functions:
- `createEmptyProgress()`: include `dailyTypes: [...ALL_PHRASE_TYPES]` in `settings`.
- `normalizePhraseTypes(types: readonly PhraseType[]): readonly PhraseType[]`: deduplicates and sorts canonically according to `PHRASE_TYPES` (`'proverb'`, `'saying'`, `'idiom'`).
- `setDailyTypes(progress: Progress, types: readonly PhraseType[], updatedAt?: string): Progress`:
  - Normalises `types` with `normalizePhraseTypes`.
  - If the normalised array is empty, returns `progress` unchanged (enforces the minimum-1 invariant at the domain layer).
  - If the normalised array equals `progress.settings.dailyTypes` element-for-element, returns the exact same `progress` reference.
  - Otherwise returns a new `Progress` with updated `settings.dailyTypes` (and `updatedAt` when supplied).
- `filterPhrasesByTypes(phrases: readonly Phrase[], types: readonly PhraseType[]): readonly Phrase[]`:
  - Returns `phrases` unchanged when `types` covers all `PHRASE_TYPES`.
  - Otherwise returns phrases whose `type` is included in `types`.
- `resetLearningProgress(progress: Progress, updatedAt?: string)`: preserves `settings.dailyTypes` along with `settings.theme` and `settings.practiceCount`.

#### Update `src/domain/dailyNavigation.ts`

Extend `resolvePhraseForDate` with an optional `dailyTypes` parameter (defaulting to all types so existing callers stay compatible):

```ts
export function resolvePhraseForDate(
  phrases: readonly Phrase[],
  viewedDateKey: string,
  todayKey: string,
  pinned: DailyPin | null,
  dailyTypes: readonly PhraseType[] = PHRASE_TYPES,
): Phrase | null;
```

Rules:
- Filter the pool first with `const activePool = filterPhrasesByTypes(phrases, dailyTypes)`.
- If `activePool.length === 0`, return `null`.
- Use `pinned` strictly when `safeViewedKey === todayKey`, `pinned?.dateKey === todayKey`, **and** `pinned.phraseId` exists inside `activePool` (so if the pinned phrase's type was disabled in Settings, it falls back cleanly to `getDailyPhrase(activePool, todayKey)`).
- For any past day (or when no valid pin exists), return `getDailyPhrase(activePool, safeViewedKey)`.

#### Update `src/domain/progressMerge.ts`

- Update `hasCustomSettings(progress: Progress): boolean` to also return `true` when `progress.settings.dailyTypes.length < PHRASE_TYPES.length`.
- Ensure `mergeProgress(local, remote, mergedAt)` carries the winning side's `settings` object (including `dailyTypes`) based on the most recent `updatedAt` timestamp (remote wins ties or missing timestamps).

### R07.2 Schema validation & Firestore Security Rules (`src/data/progressSchema.ts`, `firestore.rules`)

1. **Update `src/data/progressSchema.ts`**:
   - Define `dailyTypesSchema`:
     - Validates an array of `z.enum(['proverb', 'saying', 'idiom'])` with `.min(1)` and `.max(3)`, deduplicated and ordered canonically via `normalizePhraseTypes`.
     - Defaults to `[...ALL_PHRASE_TYPES]` strictly when the `dailyTypes` property is `undefined` (missing in older v1/v2 documents); an explicitly empty array `dailyTypes: []` MUST fail validation (`wasValid: false`).
   - Include `dailyTypes` in `progressSchema.shape.settings` and in the v1 → v2 migration helper.
2. **Update `firestore.rules`**:
   - Add helper:
     ```text
     function isValidDailyTypes(types) {
       return types is list
         && types.size() >= 1
         && types.size() <= 3
         && types.hasOnly(['proverb', 'saying', 'idiom']);
     }
     ```
   - Update `isValidProgressDocument(data)` so `data.settings.keys().hasOnly(['theme', 'practiceCount', 'dailyTypes'])` and `isValidDailyTypes(data.settings.dailyTypes)` are enforced on every `create` and `update` to `users/{userId}`.
   - Document updating/re-publishing `firestore.rules` in `docs/firebase-setup.md`.

### R07.3 Progress state wiring (`src/features/progress/`)

1. **`src/features/progress/progressReducer.ts`**:
   - Add action `{ readonly type: 'setDailyTypes'; readonly types: readonly PhraseType[]; readonly updatedAt: string }`.
   - Handle it via `applyDomainUpdate(state, (p) => setDailyTypes(p, action.types, action.updatedAt))`.
2. **`src/features/progress/ProgressProvider.tsx` & `useProgress.ts`**:
   - Expose `setDailyTypes: (types: readonly PhraseType[]) => void` on `ProgressContextValue`.
   - Calling `setDailyTypes` dispatches with `clock().toISOString()` and triggers the existing `SyncedProgressRepository` local-first + debounced cloud save pipeline automatically (no special-case sync code needed).

### R07.4 Settings UI (`src/features/settings/DailyTypesSection.tsx`, `SettingsPage.tsx`)

Create a focused component `src/features/settings/DailyTypesSection.tsx` (≤ 110 lines) styled strictly with Helder tokens and existing primitives:

- Rendered inside `SettingsPage` as a `Surface` (`variant="elevated"`, `rounded-card p-6`) positioned directly below **Weergave** and above **Voortgang**.
- Heading: `h2` (`t-heading text-text`) `nl.settings.dailyTypesHeading` (`"Dagelijkse spreuken"`).
- Description: `p` (`t-ui text-text-muted`) `nl.settings.dailyTypesDescription`.
- Loading state (`state.status === 'loading'`): renders matching `Skeleton` placeholders (`aria-busy="true"`).
- Ready state:
  - `<div role="group" aria-label={nl.settings.dailyTypesGroup} className="flex flex-wrap gap-2">` containing one `<ToggleChip>` per `PhraseType` in `PHRASE_TYPES`:
    - Label: `nl.phraseType[type].plural` (*Spreekwoorden*, *Gezegden*, *Uitdrukkingen*) with compact per-type count (e.g. `Spreekwoorden (4)` or subtle muted count badge).
    - `pressed={dailyTypes.includes(type)}`.
    - Minimum touch target ≥ `44 × 44 px` (already satisfied by `ToggleChip`).
  - **Minimum-1 guard:** When the user clicks the only currently selected chip:
    - Do not remove it (`dailyTypes` remains unchanged).
    - Show a polite inline hint (`role="status" aria-live="polite"`, `t-ui-sm text-danger` or subtle `StatusMessage` / muted warning text): `nl.settings.dailyTypesMinOne`.
    - Clear the hint automatically as soon as the user enables another type.
  - Summary line (`t-ui-sm text-text-muted tabular-nums`): `nl.settings.dailyTypesCount(activeCount, totalCount)` (computed from `filterPhrasesByTypes(phrasesList, dailyTypes).length`).
- Update `SettingsPage.tsx` to pass `phrasesList` to `<DailyTypesSection phrasesList={phrasesList} />` while keeping `SettingsPage.tsx` concise (≤ ~150 lines).

### R07.5 Today screen integration (`src/features/today/TodayPage.tsx`)

1. Read `dailyTypes` from `state.status === 'ready' ? state.progress.settings.dailyTypes : PHRASE_TYPES`.
2. Pass `dailyTypes` as the 5th argument to `resolvePhraseForDate(phrasesList, viewedDateKey, todayKey, pinned, dailyTypes)`.
3. Update the `pinDaily` guard `useEffect`:
   - Currently checks `pinnedDateRef.current !== todayKey`.
   - Ensure that if `isToday && phrase` and `state.progress.daily?.phraseId !== phrase.id` (for instance, the user just disabled the type of today's previously pinned phrase in Settings and returned to Today), `pinDaily({ dateKey: todayKey, phraseId: phrase.id })` updates the pin once without causing an effect loop (track `${todayKey}:${phrase.id}` in `pinnedKeyRef` instead of only `todayKey`!).
4. If the active pool is somehow empty (e.g. custom test dataset missing all selected types), render the existing `EmptyState` cleanly (never crash).
5. Confirm **Browse (`/alle`)** and **Practice (`/oefenen`)** remain completely unchanged.

### R07.6 Internationalisation (`src/i18n/nl.ts`)

Extend `nl.settings` with the exact Dutch strings below (keeping all existing keys intact):

```ts
settings: {
  // ...existing keys...
  dailyTypesHeading: 'Dagelijkse spreuken',
  dailyTypesDescription: 'Kies welke soorten je elke dag op Vandaag wilt zien.',
  dailyTypesGroup: 'Soorten voor dagelijkse spreuken',
  dailyTypesCount: (active: number, total: number): string =>
    `Dagelijkse selectie: ${String(active)} van de ${String(total)} spreuken.`,
  dailyTypesMinOne: 'Kies minstens één soort voor je dagelijkse spreuk.',
  resetConfirmText:
    'Al je gekende spreuken, favorieten en je reeks worden verwijderd. Je weergave en gekozen soorten blijven behouden.',
  resetConfirmTextSynced:
    'Al je gekende spreuken, favorieten en je reeks worden verwijderd uit je account. Je weergave en gekozen soorten blijven behouden.',
},
```

### R07.7 Documentation update (`docs/firebase-setup.md`)

Add a short note in `docs/firebase-setup.md` reminding the human to publish the updated `firestore.rules` (which now allows and validates `settings.dailyTypes`) whenever deploying R07.

---

## 6. Tests required

1. **`src/domain/progress.test.ts`** — extend pure unit tests (≥ 90% domain coverage):
   - `createEmptyProgress()` includes `dailyTypes: ['proverb', 'saying', 'idiom']`.
   - `setDailyTypes` deduplicates and canonically orders types (`['idiom', 'proverb']` → `['proverb', 'idiom']`).
   - `setDailyTypes` returns the same reference when unchanged and refuses an empty array `[]` (minimum-1 invariant).
   - `filterPhrasesByTypes` filters accurately for 1, 2, or 3 types and returns original reference for all 3.
   - `resetLearningProgress` preserves `settings.dailyTypes`.
2. **`src/domain/dailyNavigation.test.ts`** — extend unit tests:
   - `resolvePhraseForDate` resolves strictly from `dailyTypes` for both today and historical dates.
   - Ignores an existing today `DailyPin` whose phrase type is no longer in `dailyTypes` and picks deterministically from the active pool.
   - Keeps today's `DailyPin` when its type is still in `dailyTypes`.
3. **`src/domain/progressMerge.test.ts`** — extend unit tests:
   - `hasCustomSettings` returns `true` when `dailyTypes` is a strict subset of all 3 types.
   - `mergeProgress` preserves the winning side's `dailyTypes` based on `updatedAt`.
4. **`src/data/progressSchema.test.ts`** — extend unit tests:
   - Documents missing `settings.dailyTypes` (both v1 and pre-R07 v2) parse with `wasValid: true` and default to `['proverb', 'saying', 'idiom']`.
   - Valid subsets (e.g. `['saying']`, `['proverb', 'idiom']`) parse and normalise canonically.
   - Empty `dailyTypes: []` or unknown type values fail validation (`wasValid: false`).
5. **`src/features/settings/DailyTypesSection.test.tsx`** & **`SettingsPage.test.tsx`** — component + `axe` tests:
   - Renders all 3 `ToggleChip`s pressed by default with accurate active phrase count.
   - Toggling a chip updates `ProgressProvider` state and active phrase count immediately.
   - Clicking the last remaining active chip keeps it pressed and announces `nl.settings.dailyTypesMinOne`.
   - Enabling another chip clears the warning message.
   - Resetting progress keeps the user's chosen `dailyTypes` intact.
   - Zero `axe` violations.
6. **`src/features/today/TodayPage.test.tsx`** — extend integration tests:
   - When `settings.dailyTypes` is set to `['saying']`, Today displays a `saying` and stepping back through Daily History also displays only `saying` phrases.
   - When today's pinned phrase is a `proverb` and `dailyTypes` changes to `['idiom']`, Today replaces the card with an `idiom` and updates `progress.daily` without breaking the streak.
7. **`src/features/browse/Browse.test.tsx`** & **`src/features/practice/Practice.test.tsx`** — regression assertions:
   - Confirm Browse (`/alle`) still shows all phrases by default even when `settings.dailyTypes` is restricted to a single type.
   - Confirm Practice (`/oefenen`) still starts with all 3 types selected independently of `settings.dailyTypes`.
8. **`e2e/daily-type-preferences.spec.ts`** — Playwright E2E journeys (mobile + desktop, running against `.env.e2e` with `VITE_AUTH_MODE=mock`):
   - Open `/instellingen` → disable *Spreekwoorden* and *Uitdrukkingen* (leaving only *Gezegden*) → verify trying to disable *Gezegden* shows `"Kies minstens één soort voor je dagelijkse spreuk."` and keeps it enabled.
   - Navigate to `/` → verify today's card and previous days (via `DailyNavigator`) are all *Gezegden*.
   - Navigate to `/alle` → verify all phrase types are still shown by default.
   - Sign in → reload → sign out → verify guest defaults reset → sign back in → verify `Gezegden`-only daily preference restores from the signed-in account.
   - Zero `@axe-core/playwright` violations on `/instellingen` and `/` in light and dark modes.

---

## 7. Acceptance criteria (run and report; the human verifies live Firestore & visual items)

1. `pnpm check` (typecheck, lint, format check, unit tests with domain coverage ≥ 90%, content validation) and `pnpm e2e` pass with zero errors or warnings.
2. `pnpm build` succeeds cleanly.
3. `firestore.rules` validates `settings.dailyTypes` (1–3 valid phrase types) and rejects invalid/empty arrays.
4. **Scope invariant verified (automated + manual):** restricting `dailyTypes` filters Today (`/`) and Daily History, while Browse (`/alle`) still opens showing all phrases and Practice (`/oefenen`) keeps its own independent type selector.
5. **Human (visual & accessibility):** inspect `/instellingen` and `/` at `320 px`, `390 px`, and `1440 px` in both **light** and **dark** modes — the *Dagelijkse spreuken* section matches Helder surfaces, chips are ≥ 44×44 px, keyboard/screen-reader states (`aria-pressed`, `role="group"`, live status) are crisp, and zero horizontal overflow occurs.
6. **Human (live Spark sync verification):** publish the updated `firestore.rules`, sign in on device A, restrict daily types to e.g. *Gezegden* + *Uitdrukkingen*, verify `users/{uid}` in Firebase Console contains `settings.dailyTypes`, then open device B and verify Today (`/`) and Settings (`/instellingen`) reflect the synced preference.

---

## 8. Final report

Report all files created/updated, domain coverage percentage, command outputs for `pnpm check`, `pnpm build`, and `pnpm e2e`, and any deviation from this document with rationale.
