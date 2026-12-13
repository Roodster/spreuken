# R06 — Cloud-Synced Progression & User Preferences (Firestore)

> **Before starting:** read `AGENTS.md` completely and follow its agent protocol (plan → wait for "go" → implement → verify → commit → stop).
> This document covers **only** R06. R01–R05 must be complete (`pnpm check` and `pnpm e2e` green).
> Visual language is defined in R03b ("Helder") — reuse its semantic tokens, typography roles, elevation, and UI primitives (`Surface`, `ToggleChip`, `StatusMessage`, `Button`, `Dialog`); do **not** invent new colours, fonts, or one-off styles.
> **Where aesthetics and accessibility conflict, accessibility (WCAG 2.2 AA) wins.**

## 1. Goal

Persist and synchronise each signed-in user's complete learning progression and personal preferences externally on the free tier (**Cloud Firestore on Firebase Spark**, one compact document per user at `users/{uid}`) with instant local-first responsiveness, deterministic local-to-cloud merging on sign-in, offline resilience, and expanded user preferences — including **which expression types the user wants to see** (*spreekwoorden*, *gezegden*, *uitdrukkingen*) and their default practice round size — saved seamlessly alongside **known phrases**, **favourites**, **seen history**, **daily streak**, **daily pin**, and **theme**.

## 2. Preconditions

- `pnpm check` and `pnpm e2e` are green.
- R05 is complete: `AuthService` port, `FirebaseAuthService`, `AuthProvider` (with `onBeforeDeleteAccount`), and `AccountSection` are in place.

## 3. Architecture & Free-Tier Choice

Why **Cloud Firestore (Lite SDK) on the Firebase Spark plan** fits Spreuken's constraints:

- **Zero self-hosted backend:** Firestore stores user progress directly from the browser, authenticated by the Firebase Auth JWT from R05 and locked down per user by `firestore.rules`.
- **Free tier (no credit card):** Firebase Spark includes **1 GiB storage**, **50,000 reads/day**, **20,000 writes/day**, **20,000 deletes/day**, and **10 GiB/month egress** at €0/month with no credit card required and no Cloud Functions.
- **Minimal stored data — one tiny document per user (`users/{uid}`):** The phrase dataset stays bundled inside the app. Each account stores strictly one JSON document (~1–5 KB typical, capped strictly by Zod and `firestore.rules`). With debounced writes (`1500 ms`), a typical daily session uses **1–2 reads** and **2–5 writes**, supporting thousands of active users within the free daily quota.
- **Ultra-lightweight bundle (`firebase/firestore/lite`):** Dynamically import **`firebase/firestore/lite`** (`getFirestore`, `doc`, `getDoc`, `setDoc`, `deleteDoc`) instead of the full Firestore SDK. Because Spreuken only reads and writes a single document per user and maintains its own local-first cache, the Lite SDK avoids realtime WebChannel streaming and saves ~65+ KB gzipped compared to full Firestore.
- **Local-first speed & offline resilience:** Reads resolve immediately from the local mirror (`0 ms` perceived latency), while cloud synchronisation, merging, and debounced writes happen cleanly in the background through `SyncedProgressRepository`.

## 4. Out of scope

- Real-time multi-tab / multi-device live push listeners (`onSnapshot`).
- Storing or managing phrase content in Firestore (phrases remain statically bundled in `src/content/phrases.json`).
- Public user profiles, leaderboards, social sharing, or analytics.
- Cloud Functions or scheduled server jobs.
- PWA service worker, app manifest, and offline asset caching (R07).

---

## 5. Product & UX rules

### What is saved per account (and locally for guests)

Every `Progress` document (`schemaVersion: 2`) persists:

1. **Known phrases (`known`)** — sorted unique list of phrase IDs marked as known.
2. **Favourites (`favorites`)** — sorted unique list of favourited phrase IDs.
3. **Seen history (`seen`)** — map of `phraseId → YYYY-MM-DD` last seen date.
4. **Daily streak (`streak`)** — `{ current, longest, lastDay }`.
5. **Daily pin (`daily`)** — `{ dateKey, phraseId }` (today's pinned phrase).
6. **Settings (`settings`)**:
   - `theme: 'system' | 'light' | 'dark'` (default `'system'`).
   - `preferredTypes: readonly PhraseType[]` — **which expression types the user wants to see** (`'proverb' | 'saying' | 'idiom'`; non-empty invariant: at least 1 type must always remain selected; default `['proverb', 'saying', 'idiom']`).
   - `practiceCount: PracticeCount` — default card count on the Practice setup screen (`5 | 10 | 20 | 'all'`; default `10`).
7. **Sync timestamp (`updatedAt`)** — ISO-8601 UTC timestamp string (`string | null`, supplied via the injected `Clock`, never `new Date()` in domain) used for deterministic settings conflict resolution when merging devices.

### Lossless migration (`schemaVersion: 1` → `schemaVersion: 2`)

Existing local progress stored under R04 (`schemaVersion: 1`) must upgrade automatically and losslessly to `schemaVersion: 2` with defaults (`preferredTypes: ['proverb', 'saying', 'idiom']`, `practiceCount: 10`, `updatedAt: null`) without losing a single known phrase, favourite, seen date, streak, or theme.

### How expression-type preferences (`preferredTypes`) work across every screen

1. **Settings (`/instellingen`):**
   - Add a **"Soorten spreuken"** `Surface` (between *Weergave* and *Voortgang*) with three accessible `ToggleChip` controls for **Spreekwoorden**, **Gezegden**, and **Uitdrukkingen**, plus a polite count summary (e.g. `"Je ziet nu 12 van de 12 spreuken"`).
   - **Minimum-1 invariant:** Attempting to deselect the last remaining active type is prevented; display a polite inline status hint (`"Kies minstens één soort."`) so the user can never end up with an empty app.
2. **Today (`/`) & Daily History (`R04b`):**
   - Filter the phrase pool by `preferredTypes` (`filterPhrasesByTypes(phrasesList, preferredTypes)`) before resolving today's card and past days' cards.
   - **Pin consistency:** If `progress.daily` is pinned for today and that phrase's `type` is still in `preferredTypes`, keep it. If the user disables the type of today's pinned phrase in Settings, `resolvePhraseForDate` automatically selects today's deterministic phrase from the active `preferredTypes` pool and updates today's pin.
3. **Practice (`/oefenen`):**
   - Initialize `selectedTypes` from `progress.settings.preferredTypes` and `countOption` from `progress.settings.practiceCount` once progress is ready.
   - Changing the count updates `progress.settings.practiceCount` automatically so the user's preferred round size is remembered across sessions and devices.
   - Toggling types on `/oefenen` stays a per-session sandbox choice (so users can do an ad-hoc session of any type without unexpectedly overwriting their global Settings preference).
4. **Browse (`/alle`):**
   - Explicit URL query parameters (`?types=...`) **always take precedence** (preserving shareable URLs and R04.8 behaviour).
   - When the URL has **no** explicit `types` filter and the user has restricted `preferredTypes` (fewer than all 3 types), Browse applies `preferredTypes` as the default pool and renders a compact, accessible filter banner (`"Gefilterd op jouw voorkeuren"` with a `"Toon alle soorten"` button that adds `?types=proverb,saying,idiom` to the URL).

### Sign-in merge, multi-device sync, sign-out & account deletion

1. **First sign-in (new account, no Firestore document yet):** Automatically uploads the user's existing local guest progress to `users/{uid}` and shows a polite toast (`"Je voortgang is opgeslagen in je account."`). Nothing learned before signing in is lost.
2. **Sign-in on a second device (remote exists, local guest is empty):** Loads remote account progress directly onto the device and applies the account's saved `theme`, `preferredTypes`, and `practiceCount`.
3. **Sign-in when BOTH local guest and remote account have data:** Merges both deterministically via pure `mergeProgress(local, remote, nowIso)`:
   - `known`: sorted set union (`local.known ∪ remote.known`).
   - `favorites`: sorted set union (`local.favorites ∪ remote.favorites`).
   - `seen`: key union; for shared phrase IDs, keep the later `YYYY-MM-DD` date key.
   - `streak`: `longest = max(local.streak.longest, remote.streak.longest)`; pick `current` and `lastDay` from the side with the later `lastDay` (if tied on `lastDay`, take `max(local.streak.current, remote.streak.current)`).
   - `daily`: keep the pin with the later `dateKey` (if tied on `dateKey`, prefer `remote` for cross-device consistency).
   - `settings`: prefer the side with the later `updatedAt` timestamp (if missing or equal, prefer `remote`).
   - Save the merged document to Firestore and clear the local guest key (`spreuken:progress:v1`) so signing out later does not re-merge stale guest data into a different account on a shared device. Announce via toast (`"Je lokale voortgang is samengevoegd met je account."`).
4. **Per-user local cache & sign-out hygiene:**
   - Guest storage key remains `spreuken:progress:v1`.
   - Signed-in user mirror uses `spreuken:progress:user:<uid>:v2` (validated with Zod on read).
   - On explicit **Uitloggen**: flush any pending cloud write first (best effort), remove the signed-in user's local mirror (`spreuken:progress:user:<uid>:v2`) for shared-device privacy, and reload the guest repository cleanly.
5. **Offline resilience & sync status:**
   - Every change writes immediately to the local mirror and schedules a debounced cloud write (`1500 ms` trailing; flushed on `pagehide` and `visibilitychange` → hidden).
   - If the device is offline or a cloud write fails, mark the local mirror as dirty (`pendingSync`), surface a calm sync status in Settings (`"Offline — wordt opgeslagen zodra je weer online bent"` or `"Synchronisatie mislukt"` with a `"Opnieuw proberen"` button), and automatically retry when the browser fires the `online` event or on the next edit.
   - When a signed-in tab returns to visibility (`visibilitychange` → visible) after ≥ 60 seconds since the last sync, fetch remote progress once and merge cleanly if remote is newer, keeping phone and desktop in sync without burning Spark reads.
6. **Account deletion (`onBeforeDeleteAccount`):**
   - Wire R05's `onBeforeDeleteAccount(uid)` hook in `Providers.tsx` to delete `users/{uid}` in Firestore and remove the local mirror `spreuken:progress:user:<uid>:v2` *before* Firebase Auth deletes the user account.
7. **Reset progress (`Voortgang wissen`):**
   - Resets `known`, `favorites`, `seen`, `streak`, and `daily` while preserving `settings` (`theme`, `preferredTypes`, `practiceCount`).
   - When signed in, syncs the reset to Firestore and updates the confirmation dialog text to make clear that progress is cleared across all signed-in devices.

---

## 6. Requirements

### R06.1 Pure domain layer (`src/domain/progress.ts`, `src/domain/progressMerge.ts`, `src/domain/dailyNavigation.ts`)

All code in `src/domain/` must stay 100% pure (no React, no Firebase, no DOM, no uninjected `new Date()`/`Date.now()`, relative imports only, explicit return types and JSDoc on exported functions, ≥ 90% coverage).

#### Update `src/domain/progress.ts`

```ts
export const ALL_PHRASE_TYPES: readonly PhraseType[] = PHRASE_TYPES;
export const DEFAULT_PRACTICE_COUNT: PracticeCount = 10;

export interface ProgressSettings {
  readonly theme: ThemePreference;
  readonly preferredTypes: readonly PhraseType[];
  readonly practiceCount: PracticeCount;
}

export interface Progress {
  readonly schemaVersion: 2;
  readonly settings: ProgressSettings;
  readonly known: readonly string[];
  readonly favorites: readonly string[];
  readonly seen: Readonly<Record<string, string>>;
  readonly streak: Streak;
  readonly daily: DailyPin | null;
  readonly updatedAt: string | null;
}
```

Add/update pure functions:
- `createEmptyProgress(): Progress` — returns `schemaVersion: 2`, `settings: { theme: 'system', preferredTypes: ['proverb', 'saying', 'idiom'], practiceCount: 10 }`, empty lists/maps, zero streak, `daily: null`, `updatedAt: null`.
- `normalizePreferredTypes(types: readonly PhraseType[]): readonly PhraseType[]` — deduplicates and orders canonically by `PHRASE_TYPES` (`proverb`, `saying`, `idiom`); returns empty array if input is empty.
- `setPreferredTypes(progress: Progress, types: readonly PhraseType[], updatedAt?: string): Progress` — rejects empty arrays (returns `progress` unchanged so the minimum-1 invariant is guaranteed in domain!); canonicalises order; returns same reference if unchanged.
- `setPracticeCount(progress: Progress, count: PracticeCount, updatedAt?: string): Progress` — updates `settings.practiceCount`; returns same reference if unchanged.
- `touchUpdatedAt(progress: Progress, updatedAt: string): Progress` — returns copy with `updatedAt` updated (used by `ProgressProvider` with injected clock on user mutations).
- `resetLearningProgress(progress: Progress, updatedAt?: string): Progress` — clears `known`, `favorites`, `seen`, `streak`, `daily` while preserving all `settings` (`theme`, `preferredTypes`, `practiceCount`).
- `filterPhrasesByTypes(phrases: readonly Phrase[], types: readonly PhraseType[]): readonly Phrase[]` — pure helper returning phrases matching `types` (returns `phrases` unchanged when all 3 types are enabled).

#### Create `src/domain/progressMerge.ts`

Export pure functions:
- `hasAnyLearningProgress(progress: Progress): boolean` — returns `true` if `known.length > 0 || favorites.length > 0 || Object.keys(seen).length > 0 || streak.longest > 0 || streak.current > 0 || streak.lastDay !== null`.
- `hasCustomSettings(progress: Progress): boolean` — returns `true` if `theme !== 'system' || preferredTypes.length < PHRASE_TYPES.length || practiceCount !== DEFAULT_PRACTICE_COUNT`.
- `isProgressEffectivelyEmpty(progress: Progress): boolean` — `!hasAnyLearningProgress(progress) && !hasCustomSettings(progress)`.
- `mergeProgress(local: Progress, remote: Progress, mergedAt: string): Progress` — deterministic merge implementing §5 rules (associative and idempotent on `known`, `favorites`, `seen`, `streak.longest`).

#### Update `src/domain/dailyNavigation.ts`

- Update `resolvePhraseForDate(phrases, viewedDateKey, todayKey, pinned, preferredTypes?)`:
  - When `preferredTypes` is supplied and non-empty, filter `phrases` with `filterPhrasesByTypes(phrases, preferredTypes)` first.
  - Only honour `pinned` when `safeViewedKey === todayKey`, `pinned?.dateKey === todayKey`, **and** the pinned phrase exists in the active filtered pool (so disabling a phrase type in Settings immediately refreshes today's card to an enabled type!).

### R06.2 Schema validation & v1 → v2 migration (`src/data/progressSchema.ts`)

1. Keep `MAX_PROGRESS_ITEMS = 5000` and all existing field bounds (`PHRASE_ID_PATTERN`, `isValidDateKey`, `streak.longest >= streak.current`).
2. Validate `preferredTypes`: array of `z.enum(['proverb', 'saying', 'idiom'])`, deduplicated and canonicalised, length `1..3` (missing field defaults to all 3 types; explicitly empty `[]` fails validation).
3. Validate `practiceCount`: `z.union([z.literal(5), z.literal(10), z.literal(20), z.literal('all')]).default(10)`.
4. Validate `updatedAt`: ISO-8601 string (`z.string().datetime()`) nullable, defaulting to `null`.
5. Support both `schemaVersion: 1` and `schemaVersion: 2` in `parseProgress(raw: unknown)`:
   - A valid v1 document is upgraded losslessly to a `schemaVersion: 2` `Progress` with `wasValid: true`.
   - Any malformed or out-of-bounds document returns `{ progress: createEmptyProgress(), wasValid: false }` (never throws).

### R06.3 Ports, Firestore Lite adapter & Synced repository (`src/data/`)

#### Extend `src/data/ports.ts`

```ts
export type SyncStatus = 'local' | 'synced' | 'syncing' | 'offline' | 'error';

export interface RemoteProgressRepository {
  load(uid: string): Promise<Progress | null>; // null = document does not exist yet
  save(uid: string, progress: Progress): Promise<void>;
  delete(uid: string): Promise<void>;
}
```

Keep `ProgressRepository` clean and extend it minimally with optional lifecycle helpers (or introduce `SyncableProgressRepository extends ProgressRepository`):
- `load(): Promise<Progress>`
- `save(progress: Progress): Promise<void>`
- `clear?(): Promise<void>` (for local cache hygiene on sign-out / guest migration).

#### Create `src/data/firebase/FirestoreProgressRepository.ts`

- Uses **`firebase/firestore/lite`** (`getFirestore`, `connectFirestoreEmulator`, `doc`, `getDoc`, `setDoc`, `deleteDoc`) via a lazy helper `getFirebaseFirestore(config)` in `src/data/firebase/firebaseApp.ts`.
- Document path: `users/${uid}`.
- `load(uid)`: fetches `getDoc(doc(db, 'users', uid))`. If `!snap.exists()`, returns `null`. Otherwise validates `snap.data()` via `parseProgress`: if `!wasValid`, logs a warning via `logger.warn` and returns `progress` (never trusts raw Firestore data without Zod validation).
- `save(uid, progress)`: writes strictly the validated plain `Progress` object via `setDoc(doc(db, 'users', uid), progress)` (no extra undeclared fields so `firestore.rules` stays strict).
- `delete(uid)`: calls `deleteDoc(doc(db, 'users', uid))`.

#### Create `src/data/synced/SyncedProgressRepository.ts`

Coordinates `localGuestRepo` (`spreuken:progress:v1`), `localUserRepo` (`spreuken:progress:user:<uid>:v2`), and `remoteRepo` (`RemoteProgressRepository`) for a signed-in `uid`:
- **`hydrateOnSignIn(uid, nowIso)`**:
  1. Reads guest progress (`localGuestRepo`), user mirror (`localUserRepo`), and remote progress (`remoteRepo.load(uid)`).
  2. Resolves the authoritative `Progress` using `mergeProgress` rules (§5) and returns `{ progress, outcome: 'uploaded-local' | 'loaded-remote' | 'merged' | 'offline-fallback' }`.
  3. Writes the resolved progress to `localUserRepo`, pushes to `remoteRepo` when merged or uploaded, and clears `localGuestRepo` once the cloud write succeeds (never clear guest data before cloud persistence is confirmed!).
- **`save(progress)`**:
  - Always writes to `localUserRepo` immediately (local-first).
  - Writes to `remoteRepo.save(uid, progress)`; on failure (offline / network error), persists a small dirty flag in `localStorage` (`spreuken:sync-dirty:<uid>`) and rejects with a typed `CloudSyncError` so `ProgressProvider` surfaces `'offline'` or `'error'` cleanly and retries on `online`.
- **`refreshIfStale(uid, nowIso)`**:
  - Fetches remote progress, merges if remote differs / is newer, and updates `localUserRepo`.
- **`cleanupOnSignOut(uid)`**: removes `localUserRepo` and dirty flag.
- **`deleteAllUserData(uid)`**: awaits `remoteRepo.delete(uid)` and cleans up `localUserRepo` + dirty flag.

#### Test & E2E adapters (`src/data/memory/`, `src/data/local/`)

- **`src/data/memory/InMemoryRemoteProgressRepository.ts`**: in-memory map of `uid → Progress`, supports offline/error simulation and call inspection for Vitest.
- **`src/data/local/MockRemoteProgressRepository.ts`** (used only when `VITE_AUTH_MODE=mock` in `.env.e2e`): persists simulated cloud documents in `localStorage` under `spreuken:mock-cloud:<uid>:v2` so Playwright E2E can test guest-to-account merge, cross-reload cloud persistence, sign-out hygiene, and account deletion deterministically with zero live Firebase calls.

### R06.4 Firestore Security Rules (`firestore.rules`)

Commit a strict, self-contained `firestore.rules` file in the repository root:

```text
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    function isOwner(userId) {
      return request.auth != null && request.auth.uid == userId;
    }

    function isValidTheme(theme) {
      return theme in ['system', 'light', 'dark'];
    }

    function isValidPracticeCount(count) {
      return count in [5, 10, 20, 'all'];
    }

    function isValidPreferredTypes(types) {
      return types is list
        && types.size() >= 1
        && types.size() <= 3
        && types.hasOnly(['proverb', 'saying', 'idiom']);
    }

    function isValidProgressDocument(data) {
      return data.keys().hasOnly([
          'schemaVersion',
          'settings',
          'known',
          'favorites',
          'seen',
          'streak',
          'daily',
          'updatedAt'
        ])
        && data.schemaVersion == 2
        && data.settings is map
        && data.settings.keys().hasOnly(['theme', 'preferredTypes', 'practiceCount'])
        && isValidTheme(data.settings.theme)
        && isValidPreferredTypes(data.settings.preferredTypes)
        && isValidPracticeCount(data.settings.practiceCount)
        && data.known is list && data.known.size() <= 5000
        && data.favorites is list && data.favorites.size() <= 5000
        && data.seen is map && data.seen.size() <= 5000
        && data.streak is map
        && data.streak.keys().hasOnly(['current', 'longest', 'lastDay'])
        && data.streak.current is int && data.streak.current >= 0
        && data.streak.longest is int && data.streak.longest >= data.streak.current
        && (data.streak.lastDay == null || data.streak.lastDay is string)
        && (data.daily == null || (
          data.daily is map
          && data.daily.keys().hasOnly(['dateKey', 'phraseId'])
          && data.daily.dateKey is string
          && data.daily.phraseId is string
        ))
        && (data.updatedAt == null || data.updatedAt is string);
    }

    match /users/{userId} {
      allow read, delete: if isOwner(userId);
      allow create, update: if isOwner(userId) && isValidProgressDocument(request.resource.data);
    }

    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

### R06.5 Composition root, `ProgressProvider` & sync lifecycle (`src/app/`, `src/features/progress/`)

1. **`src/app/services.ts`**:
   - Extend `Services` with `readonly createRemoteProgressRepository: () => RemoteProgressRepository | null`.
   - When `env.VITE_BACKEND === 'firebase'`: return `FirestoreProgressRepository`.
   - When `env.VITE_BACKEND === 'local'` and `env.VITE_AUTH_MODE === 'mock'`: return `MockRemoteProgressRepository`.
   - When `env.VITE_BACKEND === 'local'` and `env.VITE_AUTH_MODE === 'auto'`: return `null` (pure local mode).
2. **`src/features/progress/progressReducer.ts` & `ProgressProvider.tsx`**:
   - Add actions `setPreferredTypes`, `setPracticeCount`, `syncStatusChange`, `replaceProgress` (for remote refresh).
   - Expose via `useProgress()`:
     - Existing methods (`setKnown`, `toggleFavorite`, `markSeen`, `completeDaily`, `setTheme`, `pinDaily`, `resetProgress`, `reload`)
     - New methods: `setPreferredTypes(types)`, `setPracticeCount(count)`, `syncNow(): Promise<void>`
     - `syncStatus: SyncStatus` (`'local' | 'synced' | 'syncing' | 'offline' | 'error'`)
   - Debounce durations: `500 ms` for local-only saves, `1500 ms` for cloud saves (local mirror still writes promptly; cloud write is debounced and flushed on `pagehide`, `visibilitychange` → hidden, and before sign-out).
   - React to `AuthProvider` state transitions (`signed-out` ↔ `signed-in`):
     - On transition to `signed-in`: run `hydrateOnSignIn`, show appropriate merge/upload toast if applicable, and re-sync `ThemeProvider` when remote settings load.
     - On transition to `signed-out`: clean up signed-in user's local mirror and load guest progress.
   - Listen to `window.addEventListener('online', ...)` (with cleanup) to flush pending dirty cloud writes automatically.
   - Listen to `document.addEventListener('visibilitychange', ...)` (with cleanup) to trigger a throttled (≥ 60 s interval) remote refresh when signed in and returning to the tab.
3. **`src/app/Providers.tsx`**:
   - Pass `onBeforeDeleteAccount` to `AuthProvider` so deleting an account deletes `users/{uid}` and cleans up local user cache before Firebase Auth removes the account.
   - Update `ThemeProgressSync` so theme also updates cleanly when a signed-in user's cloud preferences load (without creating sync loops!).

### R06.6 Screen updates (Settings, Today, Practice, Browse)

1. **`src/features/settings/SettingsPage.tsx`** (extract a dedicated `src/features/settings/PreferredTypesSection.tsx` component to keep `SettingsPage.tsx` ≤ ~150 lines):
   - Add `<PreferredTypesSection />` between *Weergave* and *Voortgang*:
     - Heading `"Soorten spreuken"`, concise description `"Kies welke soorten je wilt zien in Vandaag, Alle en als standaard bij Oefenen."`
     - `role="group"` with three `ToggleChip`s (`Spreekwoorden`, `Gezegden`, `Uitdrukkingen`) — each ≥ 44 px tall.
     - Live count (`t-ui-sm text-text-muted tabular-nums`): `nl.settings.preferredTypesCount(activeCount, totalCount)`.
     - Attempting to uncheck the last active chip keeps it selected and displays an inline polite status message (`nl.settings.preferredTypesMinOne`).
   - Show compact sync status indicator in `AccountSection` (when signed in): icon + label (`Gesynchroniseerd`, `Synchroniseren…`, `Offline opgeslagen`, or `Synchronisatie mislukt` + `"Opnieuw proberen"` button).
   - When signed in, show account-aware copy in the *Gegevens* reset section and confirmation dialog (`nl.settings.resetDescriptionSynced` / `nl.settings.resetConfirmTextSynced`).
2. **`src/features/today/TodayPage.tsx`**:
   - Pass `state.progress.settings.preferredTypes` into `resolvePhraseForDate(...)`.
   - If the active pool is non-empty and the pinned phrase's type is no longer in `preferredTypes`, `pinDaily` updates today's pin cleanly without infinite effect loops.
3. **`src/features/practice/PracticePage.tsx`**:
   - Once progress is ready, initialize `selectedTypes` from `progress.settings.preferredTypes` and `countOption` from `progress.settings.practiceCount` (guard so user edits inside the page are not clobbered by background saves).
   - When the user changes `countOption`, call `setPracticeCount(toPracticeCount(next))`.
4. **`src/features/browse/BrowsePage.tsx`**:
   - Keep `parseBrowseFilters(searchParams)` authoritative whenever `types` is present in the URL.
   - When `searchParams.get('types') === null` and `preferredTypes.length < PHRASE_TYPES.length`, filter by `preferredTypes` and display a compact Helder strip above the results (`nl.browse.usingPreferredTypes` + ghost/secondary button `nl.browse.showAllTypes` setting `?types=proverb,saying,idiom`).

### R06.7 Internationalisation (`src/i18n/nl.ts`)

Extend `nl` with the exact Dutch copy below:

```ts
settings: {
  // ...existing keys...
  preferredTypesHeading: 'Soorten spreuken',
  preferredTypesDescription: 'Kies welke soorten je wilt zien op Vandaag en als standaard bij Oefenen.',
  preferredTypesGroup: 'Voorkeur voor soorten spreuken',
  preferredTypesCount: (active: number, total: number): string =>
    `Je ziet nu ${String(active)} van de ${String(total)} spreuken.`,
  preferredTypesMinOne: 'Kies minstens één soort.',
  resetDescriptionSynced:
    'Wis al je gekende spreuken, favorieten en reeks in je account en op dit apparaat.',
  resetConfirmTextSynced:
    'Al je gekende spreuken, favorieten en je reeks worden verwijderd uit je account. Je weergave en gekozen soorten blijven behouden.',
},
sync: {
  synced: 'Gesynchroniseerd met je account',
  syncing: 'Synchroniseren…',
  offline: 'Offline — wordt opgeslagen zodra je weer online bent',
  error: 'Synchronisatie mislukt. Je wijzigingen staan veilig op dit apparaat.',
  retry: 'Opnieuw synchroniseren',
  uploadedLocalToast: 'Je voortgang is opgeslagen in je account.',
  mergedToast: 'Je lokale voortgang is samengevoegd met je account.',
},
browse: {
  // ...existing keys...
  usingPreferredTypes: 'Gefilterd op jouw gekozen soorten.',
  showAllTypes: 'Toon alle soorten',
},
```

### R06.8 External setup guide update (`docs/firebase-setup.md`)

Extend `docs/firebase-setup.md` with the Cloud Firestore Spark setup steps:
1. In Firebase Console → **Build → Firestore Database → Create database**.
2. Choose **Standard edition** on the **Spark (free) plan** (do not enable Blaze).
3. Pick an EU location closest to Dutch users (e.g. `eur3 (europe-west)` or `europe-west4 (Netherlands)`).
4. Start in **production mode** (deny all by default).
5. Open the **Rules** tab and paste the exact contents of `firestore.rules` (or deploy via `firebase deploy --only firestore:rules`), then publish.
6. Verify Spark daily limits & confirm zero Cloud Functions or paid add-ons are enabled.

---

## 7. Tests required

1. **`src/domain/progress.test.ts`** — extend tests (≥ 90% domain coverage):
   - `createEmptyProgress` returns `schemaVersion: 2` with all 3 `preferredTypes`, `practiceCount: 10`, `updatedAt: null`.
   - `setPreferredTypes` canonicalises order, deduplicates, returns same reference if unchanged, and refuses to empty the list (minimum-1 invariant).
   - `setPracticeCount` updates and short-circuits when unchanged.
   - `resetLearningProgress` clears learning state while preserving `theme`, `preferredTypes`, and `practiceCount`.
   - `filterPhrasesByTypes` filters accurately and returns original array when all 3 types are active.
2. **`src/domain/progressMerge.test.ts`** — comprehensive pure unit tests:
   - Empty checks (`hasAnyLearningProgress`, `hasCustomSettings`, `isProgressEffectivelyEmpty`).
   - Union & sorting of `known` and `favorites`.
   - `seen` takes max date key per phrase ID.
   - `streak` takes max `longest`, chooses `current`/`lastDay` from the later `lastDay` (and max `current` on tie).
   - `daily` chooses later `dateKey` (remote wins tie).
   - `settings` chooses later `updatedAt` (remote wins tie or missing timestamps).
   - Idempotency (`mergeProgress(a, a, t)` preserves all data) and commutativity on `known`, `favorites`, `seen`, `streak.longest`.
3. **`src/domain/dailyNavigation.test.ts`** — extend tests:
   - `resolvePhraseForDate` respects `preferredTypes` subset.
   - Invalidates today's `DailyPin` when the pinned phrase's type is excluded from `preferredTypes`.
4. **`src/data/progressSchema.test.ts`** — extend tests:
   - Lossless migration of a full `schemaVersion: 1` document to `schemaVersion: 2`.
   - Validation of `schemaVersion: 2` (`preferredTypes`, `practiceCount`, `updatedAt`).
   - Rejection of empty `preferredTypes: []`, unknown phrase types, invalid `practiceCount`, and over-limit arrays.
5. **`src/data/synced/SyncedProgressRepository.test.ts`** — unit tests with `InMemoryProgressRepository` + `InMemoryRemoteProgressRepository`:
   - First sign-in uploads guest progress and clears guest storage only after remote save succeeds.
   - Sign-in on new device loads remote progress cleanly.
   - Sign-in with both local and remote data merges deterministically and saves merged document.
   - Offline save writes locally, marks dirty, and flushes cleanly when `online` retry runs.
   - Sign-out clears user local mirror without deleting remote account data.
   - Account deletion deletes remote `users/{uid}` document and local mirror.
6. **`src/features/settings/SettingsPage.test.tsx`** — extend tests + `axe`:
   - Toggling expression types persists `preferredTypes` and updates active phrase count.
   - Attempting to disable the last remaining type keeps it enabled and shows `"Kies minstens één soort."`.
   - Sync status indicator displays `synced`, `syncing`, `offline`, and `error` (with working retry button).
   - Reset dialog preserves `theme`, `preferredTypes`, and `practiceCount`.
   - Zero `axe` violations.
7. **`src/features/today/TodayPage.test.tsx`**, **`src/features/practice/Practice.test.tsx`**, **`src/features/browse/Browse.test.tsx`**:
   - Today resolves only phrases matching `preferredTypes` (both today and historical days) and re-pins if pinned type is removed.
   - Practice defaults to `preferredTypes` and `practiceCount`, and persists updated `practiceCount`.
   - Browse respects `preferredTypes` when URL has no `types` param, shows `"Toon alle soorten"` shortcut, and honours explicit `?types=...` URLs.
8. **`e2e/sync-and-preferences.spec.ts`** — Playwright E2E journeys (mobile + desktop, running against `.env.e2e` with `VITE_AUTH_MODE=mock`):
   - As guest: mark a phrase known & favourite, restrict preferred expression types in Settings to *Spreekwoorden* only, verify Today shows a *Spreekwoord*, Practice pre-selects *Spreekwoorden*, and Browse filters to *Spreekwoorden* with a working `"Toon alle soorten"` action.
   - Sign in with Google → verify guest progress & preferences upload and persist across reload.
   - Sign out → verify clean guest state on device → sign back in → verify full account progress (known, favourites, preferred types, theme, streak) restores from simulated cloud.
   - Delete account → verify signed out and simulated cloud record removed.
   - Zero `@axe-core/playwright` violations in light and dark modes.

---

## 8. Acceptance criteria (run and report; the human verifies live Firestore & visual items)

1. `pnpm check` (typecheck, lint, format check, unit tests with domain coverage ≥ 90%, content validation) and `pnpm e2e` pass with zero errors or warnings.
2. `pnpm build` succeeds cleanly. Report bundle sizes confirming `firebase/firestore/lite` stays lazy-loaded out of the main Today chunk and total Firebase chunk size remains compact.
3. Zero `firebase` imports inside `src/domain/`, `src/components/`, or `src/features/`.
4. `firestore.rules` exists at repo root, denies all non-owner access, and enforces schema bounds.
5. **Human (visual & accessibility):** inspect `/instellingen`, `/`, `/alle`, and `/oefenen` at `320 px`, `390 px`, and `1440 px` in both **light** and **dark** modes — expression-type chips, sync status, and Browse preference banner align cleanly with Helder design tokens, ≥ 44×44 px touch targets, and zero horizontal overflow.
6. **Human (live Spark multi-device verification):** deploy `firestore.rules` to Firebase Spark (`docs/firebase-setup.md`), sign in on desktop and phone (or two browser profiles):
   - Toggle favourites, known phrases, theme, and preferred expression types on device A → verify a single compact document exists at `users/{uid}` in Firebase Console.
   - Sign in on device B → verify favourites, known phrases, streak, theme, preferred types, and practice count sync accurately.
   - Test offline toggle (DevTools Offline) → mark a phrase known → come back online → confirm automatic sync without data loss.
   - Verify Firestore Usage tab shows minimal reads/writes well inside Spark free-tier limits.

---

## 9. Final report

Report all files created/updated, bundle chunk breakdown (confirming `firebase/firestore/lite` lazy loading), domain coverage percentage, command outputs for `pnpm check`, `pnpm build`, and `pnpm e2e`, and any deviation from this document with rationale.
