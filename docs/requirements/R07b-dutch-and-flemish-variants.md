# R07b — Dutch (Nederlands) & Flemish (Vlaams) Expression Variants

> **Before starting:** read `AGENTS.md` completely and follow its agent protocol (plan → wait for "go" → implement → verify → commit → stop).
> This document covers **only** R07b. R01–R07 must be complete (`pnpm check` and `pnpm e2e` green).
> Visual language is defined in R03b ("Helder") — reuse its semantic tokens, typography roles, elevation, and UI primitives (`Surface`, `ToggleChip`, `TypeBadge`, `Skeleton`, `EmptyState`); do **not** invent new colours, fonts, or one-off styles.
> **Where aesthetics and accessibility conflict, accessibility (WCAG 2.2 AA) wins.**

## 1. Goal

Extend Spreuken so phrases are categorised by **regional variant** — **Nederlands** (`nl`: Nederlandse spreekwoorden, gezegden en uitdrukkingen) and **Vlaams** (`be`: Vlaamse / Belgisch-Nederlandse spreekwoorden, gezegden en uitdrukkingen) — and let users filter cleanly between them:

1. **Settings (`/instellingen`) → Today (`/`):** Every user (guests saved locally in `localStorage` and signed-in users synced automatically via Firestore `users/{uid}`) can choose **Nederlands**, **Vlaams**, or **neither** for their daily card (including Daily History). **If nothing is selected, all phrases (both Nederlands and Vlaams) are provided.**
2. **Browse (`/alle` & `/alle/:id`):** Independent **Nederlands** / **Vlaams** filter chips synced with URL query parameters (`?regions=`), where selecting neither displays all phrases.
3. **Practice (`/oefenen` & `/oefenen/sessie`):** Independent **Nederlands** / **Vlaams** filter chips on the Practice setup screen (defaulting to none selected = all regions) with live per-type availability counts and optional `?regions=` session parameter.
4. **Visual clarity & content pipeline:** Display a calm Helder `RegionBadge` (*Nederlands* / *Vlaams*) alongside `TypeBadge` on flip cards and Browse rows; tag all 1,061 existing phrases as `nl` without altering a single existing `id`; bundle a verified 18-phrase Vlaamse starter set (**Appendix A**); and update the CSV build, import, and validation tooling to support `region`.

## 2. Preconditions

- `pnpm check` and `pnpm e2e` are green.
- R02 (`src/domain/phrase.ts`, `src/content/phraseSchema.ts`, `scripts/lib/importRows.ts`, `scripts/validate-content.ts`), R04 (`BrowsePage`, `PracticePage`), R04b (`DailyNavigator`, `resolvePhraseForDate`), R06 (`SyncedProgressRepository`, `FirestoreProgressRepository`, `firestore.rules`, `mergeProgress`), and R07 (`dailyTypes`) are in place.

## 3. Out of scope

- Multi-region tagging per phrase (each phrase has a single canonical `region: 'nl' | 'be'`).
- Reclassifying existing phrases in `src/content/phrases.json` from `nl` to `be` or changing any existing phrase `id` (existing IDs are immutable because user progress references them; any later editorial reclassification stays a separate content edit).
- Bulk scraping or importing a full 365+ Vlaamse dataset in this task (Appendix A seeds 18 verified Vlaamse phrases; larger CSV batches can be imported afterwards via `pnpm content:import` / `pnpm content:sync`).
- Changing the deterministic daily hashing algorithm (`DAILY_SEED`, `getDailyPhrase`).
- Changing R07's account-gating rule for `settings.dailyTypes`.
- PWA manifest, service worker, or install prompt (R08).

---

## 4. Product & UX rules

1. **Two regional variants:**
   - `nl` — **Nederlands** (standaard-Nederlandse of specifiek Noord-Nederlandse spreekwoorden, gezegden en uitdrukkingen).
   - `be` — **Vlaams** (Vlaamse / Belgisch-Nederlandse spreekwoorden, gezegden en uitdrukkingen).
2. **"Nothing selected = all provided" invariant (everywhere):**
   - Across **Settings / Today**, **Browse**, and **Practice**, region selection is a `readonly PhraseRegion[]` whose default is `[]` (neither chip pressed).
   - When `regions` is `[]` (nothing selected) **or** contains every region (`['nl', 'be']`), **all** phrases from both Netherlands and Flanders are included.
   - Selecting only `Nederlands` (`['nl']`) filters strictly to `region === 'nl'`.
   - Selecting only `Vlaams` (`['be']`) filters strictly to `region === 'be'`.
   - Clicking an already-selected chip deselects it cleanly — there is **never** a minimum-1 lock on regions (unlike R07's `dailyTypes`). Deselecting the last active region chip returns to `[]` ("alle regio's actief").
   - Clicking the second chip while one is already active keeps both chips pressed (`['nl', 'be']`) so UI toggle feedback stays predictable and consistent with `BrowsePage`'s `ToggleChip` behaviour; functionally both `[]` and `['nl', 'be']` include all phrases.
3. **Available to everyone in Settings (guests + signed-in accounts):**
   - Unlike R07's account-only `dailyTypes`, `settings.dailyRegions` works for **all users** regardless of auth mode (`disabled`, `signed-out`, or `signed-in`).
   - Guest selections persist in `localStorage` (`spreuken:progress:v1`) and upload/merge cleanly when the user later signs in.
   - Signed-in selections sync automatically in the user's single `users/{uid}` Firestore document through R06's `SyncedProgressRepository`, updating `progress.updatedAt` via the injected `Clock`.
   - Resetting learning progress (`Voortgang wissen`) preserves `settings.dailyRegions` alongside `settings.theme`, `settings.practiceCount`, and `settings.dailyTypes`.
4. **Clean interaction with R07 (`dailyTypes`) on Today (`/`):**
   - Today's active pool is the intersection of `dailyRegions` (active for everyone) and `dailyTypes` (active for signed-in users; all 3 types for guests, preserving R07).
   - **Safe re-pinning without streak breakage:**
     - If today's pinned phrase (`progress.daily`) is still inside the active region + type pool, keep it unchanged.
     - If the user switches `dailyRegions` in Settings such that today's pinned phrase no longer matches (e.g., today's pin was `nl` and the user chooses `be`), visiting Today (`/`) resolves today's deterministic phrase from the new active pool and updates today's pin cleanly without decrementing or double-counting today's streak.
   - **Deterministic Daily History (`R04b`):** Stepping backward/forward through past days resolves each date deterministically from the same active region + type pool via `getDailyPhrase(activePool, viewedDateKey)`.
   - In Settings, `DailyTypesSection` counts reflect the user's currently active region pool so the shown totals always match what Today (`/`) will draw from.
5. **Independent Browse (`/alle`) and Practice (`/oefenen`) filters:**
   - Setting `dailyRegions` in Settings controls **Today (`/`)** only; Browse (`/alle`) and Practice (`/oefenen`) each open with no region filter selected (`[]` = all phrases) and expose their own independent `Nederlands` / `Vlaams` `ToggleChip` filters.
   - In Browse, `?regions=nl` or `?regions=be` persists across reloads and carries into `/alle/:id` detail navigation (previous/next and back link).
   - In Practice, toggling `Nederlands` / `Vlaams` immediately updates the per-type `TypeTile` availability counts (`X beschikbaar`) and total pool summary; starting a session passes `regions` in the `/oefenen/sessie` query string only when a strict subset is selected, and preserves it on *"Oefen de gemiste opnieuw"*.
6. **Lossless backwards compatibility:**
   - Existing local (`schemaVersion: 1` or `2`) and Firestore (`schemaVersion: 2`) progress documents that do not yet contain `settings.dailyRegions` parse with `wasValid: true` and default `dailyRegions` to `[]` (all regions), with zero data loss and no schema version bump (`schemaVersion` stays `2`).
   - Existing `/oefenen/sessie?types=...&count=...&seed=...` links without a `regions` query parameter continue to work unchanged (defaulting to `[]` = all regions).

---

## 5. Requirements

### R07b.1 Pure domain model & logic (`src/domain/`)

All code in `src/domain/` must stay 100% pure (no React, no Firebase, no DOM, no uninjected `new Date()`/`Date.now()`, relative imports only, explicit return types and JSDoc on exported functions, ≥ 90% coverage).

#### 1. Extend `src/domain/phrase.ts`

```ts
export const PHRASE_TYPES = ['proverb', 'saying', 'idiom'] as const;
export type PhraseType = (typeof PHRASE_TYPES)[number];

export const PHRASE_REGIONS = ['nl', 'be'] as const;
export type PhraseRegion = (typeof PHRASE_REGIONS)[number];

export interface Phrase {
  readonly id: string;
  readonly text: string;
  readonly type: PhraseType;
  readonly region: PhraseRegion;
  readonly meaning: string;
  readonly example: string;
}
```

#### 2. Extend `src/domain/progress.ts`

```ts
export const ALL_PHRASE_REGIONS: readonly PhraseRegion[] = PHRASE_REGIONS;

export interface ProgressSettings {
  readonly theme: ThemePreference;
  readonly practiceCount: PracticeCount;
  readonly dailyTypes: readonly PhraseType[];
  readonly dailyRegions: readonly PhraseRegion[];
}
```

Add/update pure functions:

- `createEmptyProgress()`: include `dailyRegions: []` in `settings` (empty = nothing selected = all regions provided).
- `normalizePhraseRegions(regions: readonly PhraseRegion[]): readonly PhraseRegion[]`: deduplicates and orders canonically according to `PHRASE_REGIONS` (`'nl'`, `'be'`).
- `isAllRegions(regions: readonly PhraseRegion[]): boolean`: returns `true` when `regions.length === 0` or `normalizePhraseRegions(regions).length === PHRASE_REGIONS.length`.
- `filterPhrasesByRegions(phrases: readonly Phrase[], regions: readonly PhraseRegion[]): readonly Phrase[]`:
  - Returns the original `phrases` reference unchanged when `isAllRegions(regions)` is `true` (covering both `[]` and `['nl', 'be']`).
  - Otherwise returns phrases whose `region` is included in the normalised `regions` list.
- `setDailyRegions(progress: Progress, regions: readonly PhraseRegion[], updatedAt?: string): Progress`:
  - Normalises `regions` with `normalizePhraseRegions`.
  - Allows `[]` (nothing selected → all regions).
  - If the normalised array equals `progress.settings.dailyRegions` element-for-element, returns the exact same `progress` reference.
  - Otherwise returns a new `Progress` with updated `settings.dailyRegions` (and `updatedAt` when supplied).
- `resetLearningProgress(progress: Progress, updatedAt?: string)`: preserves `settings.dailyRegions` along with `settings.theme`, `settings.practiceCount`, and `settings.dailyTypes`.

#### 3. Update `src/domain/dailyNavigation.ts`

Extend `resolvePhraseForDate` with an optional 6th parameter `dailyRegions` (defaulting to `[]` so all existing callers stay compatible):

```ts
export function resolvePhraseForDate(
  phrases: readonly Phrase[],
  viewedDateKey: string,
  todayKey: string,
  pinned: DailyPin | null,
  dailyTypes: readonly PhraseType[] = PHRASE_TYPES,
  dailyRegions: readonly PhraseRegion[] = [],
): Phrase | null;
```

Rules:

- Filter the pool first by region and then by type:
  ```ts
  const regionPool = filterPhrasesByRegions(phrases, dailyRegions);
  const activePool = filterPhrasesByTypes(regionPool, dailyTypes);
  ```
- If `activePool.length === 0`, return `null`.
- Use `pinned` strictly when `safeViewedKey === todayKey`, `pinned?.dateKey === todayKey`, **and** `pinned.phraseId` exists inside `activePool`.
- Otherwise resolve deterministically via `getDailyPhrase(activePool, safeViewedKey)`.

#### 4. Update `src/domain/search.ts`

Extend `PhraseFilter` with an optional `regions` field:

```ts
export interface PhraseFilter {
  readonly query: string;
  readonly types: readonly PhraseType[];
  readonly regions?: readonly PhraseRegion[];
}
```

In `filterPhrases(phrases, filter)`:

- When `filter.regions` is `undefined`, empty (`[]`), or covers all `PHRASE_REGIONS`, do not restrict by region.
- Otherwise require `allowedRegions.has(phrase.region)`.
- Preserve existing multi-token text + meaning search and Dutch `localeCompare('nl')` sorting.

#### 5. Update `src/domain/practice.ts`

Extend `PracticeSettings` with an optional `regions` field:

```ts
export interface PracticeSettings {
  readonly types: readonly PhraseType[];
  readonly regions?: readonly PhraseRegion[];
  readonly count: PracticeCount;
  readonly seed: string;
}
```

- **`selectPracticePhrases(phrases, settings)`**:
  - If `settings.types.length === 0`, return `[]`.
  - Filter by `settings.regions` first using `filterPhrasesByRegions(phrases, settings.regions ?? [])` (so `undefined`, `[]`, and `['nl', 'be']` all include every region), then filter by `settings.types`, shuffle deterministically with `settings.seed`, and slice to `settings.count`.
- **`parsePracticeSettings(searchParams)`**:
  - Read optional `regions` param (`searchParams.get('regions')?.trim()`).
  - If omitted or empty, set `regions: []` (all regions; keeps all existing URLs valid).
  - If present and non-empty, split on `,`, trim each token, validate every token is in `PHRASE_REGIONS` (any invalid token → return `null`), and deduplicate/order canonically via `normalizePhraseRegions`.

#### 6. Update `src/domain/progressMerge.ts`

- Update `hasCustomSettings(progress: Progress): boolean` to also return `true` when `!isAllRegions(progress.settings.dailyRegions)`.
- Update `mergeSettings(local, remote)` to copy `dailyRegions: [...winning.settings.dailyRegions]` alongside `dailyTypes`.

---

### R07b.2 Progress schema validation & Firestore Security Rules (`src/data/progressSchema.ts`, `firestore.rules`)

1. **Update `src/data/progressSchema.ts`**:
   - Define `dailyRegionsSchema`:
     ```ts
     const dailyRegionsSchema = z
       .array(z.enum(PHRASE_REGIONS))
       .max(PHRASE_REGIONS.length)
       .transform((regions) => normalizePhraseRegions(regions))
       .default([]);
     ```
   - Include `dailyRegions: dailyRegionsSchema` in `settingsSchema` (with default `dailyRegions: []`) and in `parseProgress` output.
   - Missing `dailyRegions` in legacy v1 or pre-R07b v2 documents parses cleanly with `wasValid: true` and `dailyRegions: []`.
   - Unknown region codes (e.g. `['fr']`) or arrays with length `> 2` fail validation (`wasValid: false`).
2. **Update `firestore.rules`**:
   - Add helper:
     ```text
     function isValidDailyRegions(regions) {
       return regions is list
         && regions.size() <= 2
         && regions.hasOnly(['nl', 'be']);
     }
     ```
   - Update `isValidProgressDocument(data)` so:
     - `data.settings.keys().hasOnly(['theme', 'practiceCount', 'dailyTypes', 'dailyRegions'])`
     - `&& isValidDailyRegions(data.settings.dailyRegions)`
   - Document re-publishing `firestore.rules` for `settings.dailyRegions` in `docs/firebase-setup.md`.

---

### R07b.3 Progress state wiring (`src/features/progress/`)

1. **`src/features/progress/progressReducer.ts`**:
   - Add action `{ readonly type: 'setDailyRegions'; readonly regions: readonly PhraseRegion[]; readonly updatedAt?: string }`.
   - Handle it via `applyDomainUpdate(state, (p) => setDailyRegions(p, action.regions), action.updatedAt)`.
2. **`src/features/progress/useProgress.ts` & `ProgressProvider.tsx`**:
   - Expose `readonly setDailyRegions: (regions: readonly PhraseRegion[]) => void` on `ProgressContextValue`.
   - Calling `setDailyRegions` dispatches `{ type: 'setDailyRegions', regions, updatedAt: nowIso() }` for **all auth states** (no `authState.status === 'signed-in'` gate — persists to `localStorage` for guests and syncs to Firestore automatically when signed in).

---

### R07b.4 Presentational UI: `RegionBadge`, `PhraseCard`, and `/design` (`src/components/`, `src/features/design/`)

1. **Create `src/components/ui/RegionBadge.tsx`** (reusable presentational UI; imports only `clsx`, `PhraseRegion` type from `@/domain/phrase`, and `nl` from `@/i18n/nl`; zero feature/data/app imports):
   ```ts
   export interface RegionBadgeProps {
     readonly region: PhraseRegion;
     readonly className?: string;
   }
   ```
   - Styled strictly with Helder tokens to sit harmoniously beside `TypeBadge`:
     - `t-eyebrow rounded-pill border-border bg-surface text-text-muted inline-flex items-center border px-2.5 py-1`
     - Text: `nl.phraseRegion[region].label` (`"Nederlands"` or `"Vlaams"`).
   - Meets WCAG 2.2 AA contrast in both light and dark modes (and remains crisp in `forced-colors: active` via its explicit `border`).
2. **Update `src/components/FlipCard/PhraseCard.tsx`**:
   - On the **front** face header, render `<TypeBadge type={phrase.type} />` and `<RegionBadge region={phrase.region} />` inside `<div className="flex flex-wrap items-center gap-1.5">`.
   - On the **back** face header, render both badges in a `shrink-0 flex items-center gap-1.5` group beside the truncated phrase text so long phrases still truncate gracefully without overflowing at `320 px` width.
3. **Update `src/features/design/ComponentsSection.tsx`**:
   - Add `<RegionBadge region="nl" />` and `<RegionBadge region="be" />` alongside the existing `TypeBadge` specimens on `/design` so light/dark contrast and alignment can be inspected visually.

---

### R07b.5 Settings UI (`src/features/settings/DailyRegionsSection.tsx`, `DailyTypesSection.tsx`, `SettingsPage.tsx`)

1. **Create `src/features/settings/DailyRegionsSection.tsx`** (≤ 110 lines), styled strictly with Helder tokens and primitives (`Surface`, `ToggleChip`, `Skeleton`):
   - Rendered inside `SettingsPage` as an elevated `Surface` (`rounded-card flex flex-col gap-4 p-6`) positioned directly below **Weergave** and above `DailyTypesSection`.
   - **Visible and interactive for everyone** (local mode, signed-out guests, and signed-in accounts).
   - Heading: `h2` (`t-heading text-text`) `nl.settings.dailyRegionsHeading` (`"Nederlands & Vlaams"`).
   - Description: `p` (`t-ui text-text-muted`) `nl.settings.dailyRegionsDescription`.
   - Loading state (`state.status === 'loading'`): matching `Skeleton` placeholders (`aria-busy="true"`).
   - Error state (`state.status === 'error'`): `nl.errors.text`.
   - Ready state:
     - `<div role="group" aria-label={nl.settings.dailyRegionsGroup} className="flex flex-wrap gap-2">` containing one `<ToggleChip>` per `PhraseRegion` in `PHRASE_REGIONS`:
       - Label: `nl.settings.dailyRegionsChipLabel(nl.phraseRegion[region].label, countsByRegion[region])` (e.g. `Nederlands (1061)`, `Vlaams (18)`).
       - `pressed={activeRegions.includes(region)}`.
       - Clicking toggles `region` in or out of `activeRegions` and calls `setDailyRegions(nextRegions)`. **No minimum-1 block:** toggling off the last pressed chip sets `dailyRegions` to `[]`.
       - Minimum touch target ≥ `44 × 44 px` (satisfied by `ToggleChip`).
     - Live summary line (`role="status" aria-live="polite" className="t-ui-sm text-text-muted tabular-nums"`):
       - When `isAllRegions(activeRegions)`: `nl.settings.dailyRegionsSummaryAll(activeCount)`.
       - When strictly `['nl']` or `['be']`: `nl.settings.dailyRegionsSummarySelected(nl.phraseRegion[selected].label, activeCount, phrasesList.length)`.
2. **Update `src/features/settings/DailyTypesSection.tsx` & `SettingsPage.tsx`**:
   - In `SettingsPage.tsx`, derive `regionFilteredPhrases` from `state.status === 'ready' ? filterPhrasesByRegions(phrasesList, state.progress.settings.dailyRegions) : phrasesList` and pass it to `<DailyTypesSection phrasesList={regionFilteredPhrases} />` so signed-in users see accurate per-type counts for their active region selection.
   - Keep `SettingsPage.tsx` concise (≤ ~180 lines; keep all existing progress stats counting against the full `phrasesList` so users never appear to lose learned phrases when toggling regions).

---

### R07b.6 Today screen integration (`src/features/today/TodayPage.tsx`)

1. Read `dailyRegions`:
   ```ts
   const dailyRegions = state.status === 'ready' ? state.progress.settings.dailyRegions : [];
   ```
   *(Not gated by `authState.status` — works for guests and signed-in accounts alike.)*
2. Keep `dailyTypes` gated as in R07 (`authState.status === 'signed-in' && state.status === 'ready' ? state.progress.settings.dailyTypes : PHRASE_TYPES`).
3. Pass both to `resolvePhraseForDate(phrasesList, viewedDateKey, todayKey, pinned, dailyTypes, dailyRegions)`.
4. Verify the existing `pinnedKeyRef` (`${todayKey}:${phrase.id}`) effect re-pins today's card automatically whenever a region change invalidates today's previous pin, without breaking or re-triggering today's streak.
5. If the combined pool is empty (e.g., synthetic test dataset with zero phrases matching the region + type intersection), render the existing `EmptyState` cleanly without crashing.

---

### R07b.7 Browse screen integration (`src/features/browse/`)

1. **Update `src/features/browse/browseFilters.ts`**:
   - Extend `BrowseFilters` with `readonly regions: readonly PhraseRegion[];`.
   - `parseBrowseFilters(searchParams)`: parse optional `regions` query param (comma-separated, validated against `PHRASE_REGIONS`, deduplicated & canonically ordered; invalid entries ignored defensively).
   - `buildBrowseSearchParams(filters)`: set `regions` param when `filters.regions.length > 0` (omitted when `[]`).
   - `applyBrowseFilters(phrases, filters, favoriteIds)`: pass `regions: filters.regions` into `filterPhrases(phrases, { query: filters.query, types: filters.types, regions: filters.regions })`.
2. **Update `src/features/browse/BrowsePage.tsx`**:
   - Add `toggleRegion(region: PhraseRegion)` using the exact same `cancelPendingSearchSync()` + `setSearchParams(..., { replace: true })` pattern as `toggleType`.
   - Render a dedicated region chip group inside the sticky filter toolbar alongside the type/favourites group:
     ```tsx
     <div role="group" aria-label={nl.browse.regionFilterGroup} className="flex flex-wrap gap-2">
       {PHRASE_REGIONS.map((region) => (
         <ToggleChip
           key={region}
           pressed={filters.regions.includes(region)}
           onPressedChange={() => toggleRegion(region)}
           className="shrink-0"
         >
           {nl.phraseRegion[region].label}
         </ToggleChip>
       ))}
     </div>
     ```
   - Selecting neither region chip shows all phrases (both `nl` and `be`).
   - In each list row, render `<RegionBadge region={phrase.region} />` beside `<TypeBadge type={phrase.type} />` inside `<div className="flex shrink-0 flex-wrap items-center gap-1.5">`.
   - `clearFilters()` clears `q`, `types`, `regions`, and `fav` together cleanly.
3. **Verify `src/features/browse/PhraseDetailPage.tsx`**:
   - Confirm prev/next navigation and the back link automatically honour `?regions=` via `parseBrowseFilters` / `applyBrowseFilters` and `preservedSearch`.

---

### R07b.8 Practice screen integration (`src/features/practice/`)

1. **Update `src/features/practice/PracticePage.tsx`**:
   - Add local state `const [selectedRegions, setSelectedRegions] = useState<readonly PhraseRegion[]>([]);` (empty by default = nothing selected = all regions provided).
   - Add a `<fieldset className="flex flex-col gap-3">` positioned directly above the **Soort** (`typeLegend`) fieldset:
     - `<legend className="t-eyebrow mb-2">{nl.practice.regionLegend}</legend>` (`"Herkomst"`).
     - `<div role="group" aria-label={nl.practice.regionLegend} className="flex flex-wrap gap-2">` with one `<ToggleChip>` per `PhraseRegion` in `PHRASE_REGIONS`, displaying `{nl.practice.regionChipLabel(nl.phraseRegion[region].label, countsByRegion[region])}`.
     - Subtle helper line (`t-ui-sm text-text-muted`): when `isAllRegions(selectedRegions)`, show `nl.practice.regionAllHint` (`"Niets geselecteerd: Nederlandse en Vlaamse spreuken doen allebei mee."`).
   - Derive `regionPool = filterPhrasesByRegions(phrasesList, selectedRegions)` and compute `countsByType` and `poolSize` from `regionPool` so `TypeTile` availability counts update immediately when toggling `Nederlands` or `Vlaams`.
   - In `handleStart()`: include `regions: normalizePhraseRegions(selectedRegions).join(',')` in the `/oefenen/sessie` `URLSearchParams` **only when `!isAllRegions(selectedRegions)`** (omit when all regions are active).
2. **Update `src/features/practice/PracticeSessionPage.tsx`**:
   - In `handleRetryMissed()`: preserve `regions` in `nextParams` whenever `settings.regions && !isAllRegions(settings.regions)`.

---

### R07b.9 Content schema, dataset migration & content tooling (`src/content/`, `scripts/`, `content/`)

1. **Update `src/content/phraseSchema.ts`**:
   - Add `region: z.enum(PHRASE_REGIONS)` to `phraseSchema` (`satisfies z.ZodType<Phrase>`).
   - Keep `phrasesFileSchema` at `schemaVersion: 1` with existing uniqueness refinements on `id` and normalized `text`.
2. **Migrate `src/content/phrases.json` & add starter Vlaamse set**:
   - Add `"region": "nl"` to all 1,061 existing entries in `src/content/phrases.json` without changing any existing `id`, `text`, `type`, `meaning`, or `example`.
   - Add the 18 verified Vlaamse (`"region": "be"`) starter entries listed in **Appendix A** (6 `proverb`, 6 `saying`, 6 `idiom`), keeping the entire `phrases` array sorted alphabetically by `id` (2-space indent, trailing newline).
3. **Update `scripts/lib/importRows.ts` & `scripts/import-csv.ts`**:
   - Extend `CsvRow` and `csvRowsSchema` with optional `region?: string`.
   - Add `REGION_ALIASES`:
     - `'nl'`, `'nederland'`, `'nederlands'`, `'dutch'` → `'nl'`
     - `'be'`, `'belgie'`, `'belgië'`, `'belgisch'`, `'vlaams'`, `'vlaanderen'`, `'flemish'` → `'be'`
   - Region resolution rules per approved CSV row:
     - Non-empty `region` column: map through `REGION_ALIASES`; if unrecognised, record an `ImportIssue` error and skip the row.
     - Empty/omitted `region` column: preserve the existing phrase's `region` when updating an existing phrase, otherwise default to `'nl'` (so older CSV exports without a `region` column continue to import seamlessly).
4. **Update `scripts/build_phrases_csv.py` & `scripts/test_build_phrases_csv.py`**:
   - Add `"region"` to `CSV_FIELDNAMES`: `("id", "phrase", "type", "region", "meaning", "example", "status")`.
   - Support an explicit `region` / `regio` / `herkomst` column in input CSVs (normalising aliases to `nl` or `be`), infer `be` when a source filename contains `vlaam` or `belg` and no column is provided, preserve existing `region` from `src/content/phrases.json` on matching phrases, and default otherwise to `nl`.
   - Update Python unit tests in `scripts/test_build_phrases_csv.py` accordingly.
5. **Update `scripts/validate-content.ts`**:
   - Print counts **per region** (`nl`, `be`) in addition to counts per type (`proverb`, `saying`, `idiom`).
   - Keep the existing total `< 365` warning and add an informational warning (exit 0) if any region has fewer than 365 phrases (e.g., `Warning: region "be" has fewer than 365 phrases: daily cards filtered to this region will repeat within a year`).
6. **Update `content/templates/phrases-template.csv`**:
   - Add the `region` column and include both an `nl` row (`approved`) and a `be` row (`approved` or `draft`) as clear examples.
7. **Update `src/test/factories.ts`**:
   - Add `region: 'nl'` as the default in `makePhrase(overrides?)` (overridable via `makePhrase({ region: 'be' })`), keeping all existing tests deterministic and independent of the real dataset.

---

### R07b.10 Internationalisation (`src/i18n/nl.ts`) & Documentation (`docs/firebase-setup.md`, `README.md`)

1. **Extend `src/i18n/nl.ts`** with the exact Dutch strings below (keep all existing keys intact; update `settings.aboutText` and reset confirmation copy to reflect both Dutch and Flemish variants cleanly):

```ts
phraseRegion: {
  nl: { label: 'Nederlands' },
  be: { label: 'Vlaams' },
},
```

Extend `browse`:

```ts
browse: {
  // ...existing keys...
  regionFilterGroup: 'Filter op herkomst',
},
```

Extend `practice`:

```ts
practice: {
  // ...existing keys...
  regionLegend: 'Herkomst',
  regionChipLabel: (label: string, count: number): string => `${label} (${String(count)})`,
  regionAllHint: 'Niets geselecteerd: Nederlandse en Vlaamse spreuken doen allebei mee.',
},
```

Extend/update `settings`:

```ts
settings: {
  // ...existing keys...
  dailyRegionsHeading: 'Nederlands & Vlaams',
  dailyRegionsDescription:
    'Kies welke herkomst je elke dag op Vandaag wilt zien. Laat beide uit om alles te ontvangen.',
  dailyRegionsGroup: 'Herkomst voor dagelijkse spreuken',
  dailyRegionsChipLabel: (label: string, count: number): string => `${label} (${String(count)})`,
  dailyRegionsSummaryAll: (total: number): string =>
    `Alle herkomsten actief (Nederlands & Vlaams): ${String(total)} spreuken.`,
  dailyRegionsSummarySelected: (label: string, active: number, total: number): string =>
    `Alleen ${label}: ${String(active)} van de ${String(total)} spreuken.`,
  resetConfirmText:
    'Al je gekende spreuken, favorieten en je reeks worden verwijderd. Je weergave en gekozen voorkeuren blijven behouden.',
  resetConfirmTextSynced:
    'Al je gekende spreuken, favorieten en je reeks worden verwijderd uit je account. Je weergave en gekozen voorkeuren blijven behouden.',
  aboutText:
    'Spreuken helpt je Nederlandse en Vlaamse spreekwoorden, gezegden en uitdrukkingen te leren, elke dag een beetje.',
},
```

2. **Update `docs/firebase-setup.md`**:
   - Note in section 6 that `firestore.rules` now also validates `settings.dailyRegions` and must be re-published in Firebase Console when deploying R07b.
3. **Update `README.md`**:
   - Briefly mention Dutch & Flemish (`nl` / `be`) variant support and the `region` column in the content import documentation.

---

## 6. Tests required

1. **`src/domain/progress.test.ts`** — extend pure unit tests (≥ 90% domain coverage):
   - `createEmptyProgress()` sets `settings.dailyRegions` to `[]`.
   - `normalizePhraseRegions` deduplicates and canonically orders (`['be', 'nl', 'be']` → `['nl', 'be']`).
   - `isAllRegions` returns `true` for `[]` and `['nl', 'be']`, and `false` for `['nl']` or `['be']`.
   - `filterPhrasesByRegions` returns the exact original array reference for `[]` and `['nl', 'be']`, and filters strictly for `['nl']` and `['be']`.
   - `setDailyRegions` accepts `[]`, `['nl']`, `['be']`, `['nl', 'be']`, short-circuits with same reference when unchanged, and updates `updatedAt` when supplied.
   - `resetLearningProgress` preserves `settings.dailyRegions`.
2. **`src/domain/dailyNavigation.test.ts`** — extend unit tests:
   - `resolvePhraseForDate` with `dailyRegions: []` or `['nl', 'be']` resolves from the full pool.
   - `resolvePhraseForDate` with `dailyRegions: ['be']` resolves strictly Flemish phrases for both today and past days, and ignores a today `DailyPin` whose phrase has `region: 'nl'`.
   - Intersection of `dailyTypes` and `dailyRegions` filters accurately and returns `null` if the intersection is empty.
3. **`src/domain/search.test.ts`** — extend unit tests:
   - `filterPhrases` with omitted `regions`, `regions: []`, and `regions: ['nl', 'be']` returns all matching regions.
   - `filterPhrases` with `regions: ['be']` or `regions: ['nl']` filters strictly and composes with `query` and `types`.
4. **`src/domain/practice.test.ts`** — extend unit tests:
   - `selectPracticePhrases` with omitted `regions`, `[]`, or `['nl', 'be']` includes all regions; `['be']` or `['nl']` restricts strictly.
   - `parsePracticeSettings` parses valid `regions=be`, `regions=nl`, `regions=be,nl`, defaults omitted `regions` to `[]`, and returns `null` for invalid region values (`regions=fr`).
5. **`src/domain/progressMerge.test.ts`** — extend unit tests:
   - `hasCustomSettings` returns `false` for `dailyRegions: []` and `['nl', 'be']`, and `true` for `['nl']` or `['be']`.
   - `mergeProgress` preserves the winning side's `dailyRegions` based on `updatedAt`.
6. **`src/data/progressSchema.test.ts`** — extend unit tests:
   - Legacy v1 and pre-R07b v2 documents missing `settings.dailyRegions` parse with `wasValid: true` and `dailyRegions: []`.
   - Valid `[]`, `['nl']`, `['be']`, and `['be', 'nl']` parse and normalise canonically (`['nl', 'be']`).
   - Invalid values (`['fr']`) or over-length arrays (`['nl', 'be', 'nl']`) fail validation (`wasValid: false`).
7. **`src/content/phraseSchema.test.ts`, `src/content/loadPhrases.test.ts`, `scripts/lib/importRows.test.ts`, & `scripts/test_build_phrases_csv.py`**:
   - Missing or invalid `region` fails `phraseSchema`.
   - Real `src/content/phrases.json` validates cleanly, contains both `nl` (≥ 1,061) and `be` (≥ 18) entries, and preserves all existing IDs.
   - `rowsToPhrases` maps all Dutch/English/Belgian region aliases, defaults omitted `region` cleanly (preserving existing phrase's `region` on update, `'nl'` for new rows), and reports invalid region values.
   - Python CSV builder tests pass (`python3 -m unittest scripts/test_build_phrases_csv.py`).
8. **`src/components/ui/RegionBadge.test.tsx` & `src/components/FlipCard/PhraseCard.test.tsx`**:
   - `RegionBadge` renders `"Nederlands"` for `'nl'` and `"Vlaams"` for `'be'` with zero `axe` violations.
   - `PhraseCard` displays both `TypeBadge` and `RegionBadge` on front and back without breaking flip interaction or accessibility.
9. **`src/features/settings/DailyRegionsSection.test.tsx` & `SettingsPage.test.tsx`** — component + `axe` tests:
   - Interactive for both signed-out guests and signed-in users.
   - Starts with neither chip pressed (`aria-pressed="false"`) and shows *"Alle herkomsten actief"*.
   - Selecting `Vlaams` updates `dailyRegions` to `['be']` and updates summary + `DailyTypesSection` counts.
   - Clicking `Vlaams` again deselects it back to `[]` (no minimum-1 error) and restores all phrases.
   - Resetting progress preserves `settings.dailyRegions`.
   - Zero `axe` violations.
10. **`src/features/today/TodayPage.test.tsx`** — extend integration tests:
    - Guest with `dailyRegions: ['be']` receives a Flemish daily phrase on Today and across Daily History steps.
    - Changing `dailyRegions` from `[]` to `['be']` when today's pin was `'nl'` replaces the card with a `'be'` phrase and updates `progress.daily` without breaking the streak.
    - Guest with `dailyRegions: []` receives phrases from the full combined pool.
11. **`src/features/browse/Browse.test.tsx` & `src/features/practice/Practice.test.tsx`**:
    - Browse: starts with neither region chip pressed (shows both NL and Vlaams); clicking `Vlaams` filters list and syncs `?regions=be`; clicking again clears `?regions` and restores all; `RegionBadge` renders on rows; `/alle/:id` preserves `?regions=be` for prev/next and back link.
    - Practice: starts with neither region chip pressed (all regions active); selecting `Vlaams` updates `TypeTile` counts and starts `/oefenen/sessie` with `regions=be`; deselecting restores full counts and omits `regions` from URL; session draws only from selected region(s).
    - Zero `axe` violations.
12. **`e2e/regional-variants.spec.ts`** — Playwright E2E journeys (mobile + desktop, running against `.env.e2e` with `VITE_AUTH_MODE=mock`):
    - **Guest Settings → Today:** Open `/instellingen` as guest → verify *Nederlands & Vlaams* starts with neither chip pressed → select *Vlaams* → navigate to `/` → verify today's card and previous days (via `DailyNavigator`) carry the `Vlaams` badge → return to `/instellingen` → deselect *Vlaams* (nothing selected) → verify summary reports all phrases active again.
    - **Browse (`/alle`):** Verify both *Nederlands* and *Vlaams* phrases appear with nothing selected → toggle *Vlaams* → verify only `Vlaams` rows appear and `?regions=be` survives reload → deselect *Vlaams* → verify all phrases return.
    - **Practice (`/oefenen`):** Select *Vlaams* → verify `TypeTile` counts match Vlaams subset → start session → verify session cards are all `Vlaams`.
    - **Account sync:** Sign in → select *Vlaams* in Settings → reload → sign out → sign back in → verify `Vlaams` preference restores from the signed-in account.
    - Zero `@axe-core/playwright` violations on `/`, `/alle`, `/oefenen`, and `/instellingen` in light and dark modes.

---

## 7. Acceptance criteria (run and report; the human verifies live Firestore & visual items)

1. `pnpm check` (typecheck, lint, format check, unit tests with domain & `scripts/lib` coverage ≥ 90%, content validation) and `pnpm e2e` pass with zero errors or warnings.
2. `python3 -m unittest scripts/test_build_phrases_csv.py` passes cleanly.
3. `pnpm build` succeeds cleanly.
4. `pnpm validate:content` reports valid content with per-region (`nl`: 1,061+, `be`: 18+) and per-type summaries, with zero existing IDs altered.
5. `firestore.rules` validates `settings.dailyRegions` (`0–2` entries from `['nl', 'be']`) and rejects invalid values or > 2 entries.
6. **"Nothing selected = all provided" invariant verified (automated + manual):** On Settings/Today, Browse, and Practice, leaving both *Nederlands* and *Vlaams* unselected provides all phrases; selecting one filters strictly to that region; deselecting it returns smoothly to all phrases.
7. **Human (visual & accessibility):** Inspect `/`, `/alle`, `/oefenen`, `/instellingen`, and `/design` at `320 px`, `390 px`, and `1440 px` in both **light** and **dark** modes — `RegionBadge` pairs cleanly with `TypeBadge` on cards and list rows, filter chips stay ≥ 44×44 px, contrast passes WCAG 2.2 AA, and zero horizontal overflow occurs.
8. **Human (live Spark sync verification):** Publish the updated `firestore.rules`, set *Vlaams* on device A while signed in, confirm `users/{uid}` in Firebase Console contains `settings.dailyRegions: ['be']`, and verify device B reflects the synced preference on Today (`/`) and Settings (`/instellingen`).

---

## 8. Final report

Report all files created/updated, domain and `scripts/lib` coverage percentages, `pnpm validate:content` output, command outputs for `pnpm check`, `pnpm build`, `pnpm e2e`, and Python unit tests, and any deviation from this document with rationale.

---

## Appendix A — Starter Vlaamse phrases (`region: "be"`)

Merge these 18 verified Vlaamse entries (6 `proverb`, 6 `saying`, 6 `idiom`) into `src/content/phrases.json` sorted alphabetically by `id` alongside all 1,061 existing `region: "nl"` entries. None of these IDs or normalized texts collide with the existing dataset.

```json
[
  {
    "id": "al-te-goed-is-andermans-zot",
    "text": "Al te goed is andermans zot.",
    "type": "proverb",
    "region": "be",
    "meaning": "Wie altijd te behulpzaam en toegeeflijk is, loopt het risico dat anderen misbruik van hem maken.",
    "example": "Hij zei weer ja op een extra shift zonder vergoeding; al te goed is andermans zot."
  },
  {
    "id": "als-de-hemel-valt-hebben-we-allemaal-een-blauwe-klak",
    "text": "Als de hemel valt, hebben we allemaal een blauwe klak.",
    "type": "proverb",
    "region": "be",
    "meaning": "Gezegd om iemand gerust te stellen die zich zorgen maakt over iets heel onwaarschijnlijks.",
    "example": "Maak je nu niet ongerust over elk rampscenario: als de hemel valt, hebben we allemaal een blauwe klak."
  },
  {
    "id": "als-het-regent-in-parijs-druppelt-het-in-brussel",
    "text": "Als het regent in Parijs, druppelt het in Brussel.",
    "type": "proverb",
    "region": "be",
    "meaning": "Grote gebeurtenissen in het buitenland of bij belangrijke spelers hebben ook merkbaar invloed op eigen bodem.",
    "example": "Zodra de grote beurzen zakken, voelen we dat hier meteen: als het regent in Parijs, druppelt het in Brussel."
  },
  {
    "id": "als-ons-kat-een-koe-was-konden-we-ze-melken-achter-de-stoof",
    "text": "Als ons kat een koe was, konden we ze melken achter de stoof.",
    "type": "proverb",
    "region": "be",
    "meaning": "Met nutteloze 'als'-redeneringen schiet je niets op; wensdenken verandert de werkelijkheid niet.",
    "example": "Als we eerder vertrokken waren hadden we geen file gehad, maar ja, als ons kat een koe was, konden we ze melken achter de stoof."
  },
  {
    "id": "buiten-categorie",
    "text": "Buiten categorie.",
    "type": "saying",
    "region": "be",
    "meaning": "Van uitzonderlijke kwaliteit; ver boven het gemiddelde verheven.",
    "example": "Haar pianospel tijdens het slotconcert was werkelijk buiten categorie."
  },
  {
    "id": "de-pedalen-verliezen",
    "text": "De pedalen verliezen.",
    "type": "idiom",
    "region": "be",
    "meaning": "De controle, rust of concentratie volledig kwijtraken.",
    "example": "Toen er drie foutmeldingen tegelijk verschenen, verloor hij even de pedalen."
  },
  {
    "id": "een-boon-hebben-voor-iemand",
    "text": "Een boon hebben voor iemand.",
    "type": "idiom",
    "region": "be",
    "meaning": "Een bijzonder zwak of warme genegenheid voor iemand hebben.",
    "example": "Iedereen ziet meteen dat hij al jaren een boon heeft voor zijn buurvrouw."
  },
  {
    "id": "goesting-is-koop",
    "text": "Goesting is koop.",
    "type": "proverb",
    "region": "be",
    "meaning": "Wanneer je ergens echt zin in hebt, ben je sneller bereid om er tijd, moeite of geld voor over te hebben.",
    "example": "Die handgemaakte fiets was niet goedkoop, maar goesting is koop."
  },
  {
    "id": "met-iemands-voeten-spelen",
    "text": "Met iemands voeten spelen.",
    "type": "idiom",
    "region": "be",
    "meaning": "Iemand voor de gek houden, uitdagen of niet serieus nemen.",
    "example": "Zeg nu eens eerlijk wat er aan de hand is en speel niet langer met mijn voeten."
  },
  {
    "id": "met-spek-schieten",
    "text": "Met spek schieten.",
    "type": "idiom",
    "region": "be",
    "meaning": "Sterk overdrijven of opscheppen met straffe verhalen.",
    "example": "Neem zijn vissersverhalen maar met een korrel zout, want hij schiet graag met spek."
  },
  {
    "id": "op-een-boogscheut",
    "text": "Op een boogscheut.",
    "type": "saying",
    "region": "be",
    "meaning": "Heel dichtbij, op zeer korte afstand.",
    "example": "Het station ligt op een boogscheut van ons nieuwe kantoor."
  },
  {
    "id": "op-zijn-duizend-gemakken",
    "text": "Op zijn duizend gemakken.",
    "type": "saying",
    "region": "be",
    "meaning": "Heel kalm en rustig aan, zonder enige haast.",
    "example": "Op zondagochtend ontbijten we altijd op ons duizend gemakken in de tuin."
  },
  {
    "id": "tussen-de-soep-en-de-patatten",
    "text": "Tussen de soep en de patatten.",
    "type": "saying",
    "region": "be",
    "meaning": "Snel tussendoor, zonder er rustig voldoende tijd of aandacht aan te besteden.",
    "example": "Zo'n belangrijke beslissing mag je niet tussen de soep en de patatten nemen."
  },
  {
    "id": "van-zijn-melk-zijn",
    "text": "Van zijn melk zijn.",
    "type": "idiom",
    "region": "be",
    "meaning": "Geschrokken, ontdaan of helemaal van streek zijn.",
    "example": "Na dat onverwachte telefoontje was ze de hele namiddag van haar melk."
  },
  {
    "id": "vele-kleintjes-maken-een-groot",
    "text": "Vele kleintjes maken een groot.",
    "type": "proverb",
    "region": "be",
    "meaning": "Veel kleine bijdragen of besparingen leveren samen een aanzienlijk resultaat op.",
    "example": "Elke week een klein bedrag opzijzetten lijkt weinig, maar vele kleintjes maken een groot."
  },
  {
    "id": "zijn-kar-keren",
    "text": "Zijn kar keren.",
    "type": "idiom",
    "region": "be",
    "meaning": "Plots van mening, houding of standpunt veranderen.",
    "example": "Eerst was hij fel tegen het voorstel, maar na de vergadering keerde hij helemaal zijn kar."
  },
  {
    "id": "zo-plat-als-een-vijg",
    "text": "Zo plat als een vijg.",
    "type": "saying",
    "region": "be",
    "meaning": "Helemaal uitgeput, futloos of zonder enige energie.",
    "example": "Na die lange fietstocht door de Vlaamse Ardennen was ik zo plat als een vijg."
  },
  {
    "id": "zo-zot-als-een-achterdeur",
    "text": "Zo zot als een achterdeur.",
    "type": "saying",
    "region": "be",
    "meaning": "Heel uitbundig, grappig of buitengewoon eigenzinnig.",
    "example": "Onze jongste hond is zo zot als een achterdeur zodra hij sneeuw ziet."
  }
]
```
