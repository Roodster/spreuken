# R02 — Domain logic, content model and content tooling

> **Before starting:** read `AGENTS.md` completely and follow its agent protocol (plan → wait for "go" → implement → verify → commit → stop).
> This document covers **only** R02. R01 must be complete (`pnpm check` green).

## 1. Goal

Implement all business logic as **pure, fully tested TypeScript** with no UI: the phrase model, daily pick, practice selection, search,
progress transitions, streak logic, and the content pipeline (schema, validation, CSV import). The human sees results in the terminal.

## 2. Preconditions

- R01 acceptance criteria hold. Run `pnpm check` first and report the result.

## 3. Out of scope

Any React code, routing, persistence, Firebase.

## 4. Naming and shared types (use exactly these names)

```ts
// src/domain/phrase.ts
export const PHRASE_TYPES = ['proverb', 'saying', 'idiom'] as const;
export type PhraseType = (typeof PHRASE_TYPES)[number];

export interface Phrase {
  readonly id: string;      // immutable slug, e.g. "kat-uit-de-boom-kijken"
  readonly text: string;    // the phrase, as written in Dutch
  readonly type: PhraseType;
  readonly meaning: string; // Dutch, plain language, one sentence
  readonly example: string; // Dutch, original sentence using the phrase
}
```

Dutch labels (live in `src/i18n/nl.ts` in R03; not in the domain): `proverb` = Spreekwoord, `saying` = Gezegde, `idiom` = Uitdrukking.

Working definitions (the human may refine them; they are documented, not enforced by code):

- **proverb** — a complete sentence expressing a general truth or advice.
- **idiom** — a fixed figurative phrase that is part of a sentence, usually verb-based.
- **saying** — a short, familiar stock phrase or fixed comparison used as a remark.

## 5. Requirements

### R02.1 Dates and clock (`src/domain/date.ts`)

- `type Clock = () => Date`.
- `toDateKey(date: Date): string` → local `YYYY-MM-DD` built from `getFullYear/getMonth/getDate` (never from `toISOString`).
- `isValidDateKey(value: string): boolean` (format **and** real calendar date).
- `dateKeyToDayNumber(key: string): number` → integer days since 1970-01-01 using `Date.UTC` (no DST drift).
- `addDays(key: string, days: number): string`.
- `previousDateKey(key: string): string`.

### R02.2 Randomness (`src/domain/random.ts`)

- `hashStringToSeed(input: string): number` — FNV-1a 32-bit.
- `createRng(seed: number): () => number` — Mulberry32, returns floats in `[0, 1)`.
- `shuffle<T>(items: readonly T[], rng: () => number): T[]` — Fisher–Yates, **non-mutating**.

### R02.3 Slugs (`src/domain/slug.ts`)

- `slugify(text: string): string` — lowercase; strip diacritics (NFD); apostrophes removed; non-alphanumerics → `-`; collapse and trim dashes; max 80 chars cut at a dash boundary.
- Valid id regex exported as `PHRASE_ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/`.

### R02.4 Daily pick (`src/domain/dailyPick.ts`)

- `getDailyPhrase(phrases: readonly Phrase[], dateKey: string): Phrase | null`
  1. Empty list → `null`.
  2. Sort phrases by `id` (so the result is independent of input order).
  3. Shuffle with `createRng(hashStringToSeed(DAILY_SEED))` where `DAILY_SEED` is an exported constant (`'spreuken-daily-v1'`).
  4. Index = `mod(dateKeyToDayNumber(dateKey), phrases.length)`; return that element.
- Guarantees to test: same date → same phrase; any `n` consecutive days cover each of `n` phrases exactly once; input order does not matter;
  month/year/leap-day/DST-change boundaries behave; negative day numbers are handled by a correct `mod`.
- Document in JSDoc that adding phrases changes the future schedule (progress stores a pinned daily pick for that reason; see R04).

### R02.5 Practice selection (`src/domain/practice.ts`)

```ts
export const PRACTICE_COUNT_OPTIONS = [5, 10, 20, 'all'] as const;
export type PracticeCount = (typeof PRACTICE_COUNT_OPTIONS)[number];

export interface PracticeSettings {
  readonly types: readonly PhraseType[]; // must contain at least one type
  readonly count: PracticeCount;
  readonly seed: string;                 // injected, makes a session reproducible and reload-safe
}

export function selectPracticePhrases(phrases: readonly Phrase[], settings: PracticeSettings): Phrase[];
```

- Filter by `types`; empty `types` → `[]`. Shuffle (seed via `hashStringToSeed(settings.seed)`); take `count` (or all). If fewer phrases exist than `count`, return all.
- No duplicates; never mutates input; same input + seed → same output.
- Also export `parsePracticeSettings(searchParams: URLSearchParams): PracticeSettings | null` that validates `types` (comma-separated), `count` and `seed` from a URL query (used by R04). Invalid → `null`.
  (This function takes a `URLSearchParams`, which is a standard JS global and is allowed in `domain`.)

### R02.6 Search and filter (`src/domain/search.ts`)

- `normalizeForSearch(value: string): string` — NFD, strip combining marks, lowercase, collapse whitespace, trim.
- `filterPhrases(phrases, { query, types })`: a phrase matches when **every** whitespace-separated query token is a substring of the normalized `text + ' ' + meaning`,
  and (if `types` is non-empty) its type is in `types`. Result sorted by normalized `text` using `localeCompare` with `'nl'`. Pure and stable.
- Empty query + empty types → all phrases sorted.

### R02.7 Progress model and transitions (`src/domain/progress.ts`)

```ts
export type ThemePreference = 'system' | 'light' | 'dark';

export interface Streak {
  readonly current: number;
  readonly longest: number;
  readonly lastDay: string | null; // dateKey of the last completed daily card
}

export interface DailyPin {
  readonly dateKey: string;
  readonly phraseId: string;
}

export interface Progress {
  readonly schemaVersion: 1;
  readonly settings: { readonly theme: ThemePreference };
  readonly known: readonly string[];       // phrase ids the user marked as known
  readonly favorites: readonly string[];
  readonly seen: Readonly<Record<string, string>>; // phraseId -> dateKey last seen
  readonly streak: Streak;
  readonly daily: DailyPin | null;
}
```

Pure functions (all return a **new** `Progress`; if nothing changes return the **same reference**):
`createEmptyProgress()`, `setKnown(progress, phraseId, known: boolean)`, `toggleFavorite(progress, phraseId)`,
`recordSeen(progress, phraseId, dateKey)`, `setTheme(progress, theme)`, `pinDaily(progress, pin)`, `completeDaily(progress, dateKey)` (applies the streak rule),
plus selectors `isKnown`, `isFavorite`, `countKnown(progress, phrases)` (counts only ids that exist in `phrases`).
Arrays stay unique and sorted alphabetically for deterministic storage.

### R02.8 Streak (`src/domain/streak.ts`)

`applyDailyCompletion(streak: Streak, todayKey: string): Streak`

- `lastDay === todayKey` → unchanged. `lastDay === previousDateKey(todayKey)` → `current + 1`. Otherwise → `current = 1`.
- `longest = max(longest, current)`; `lastDay = todayKey`.
- Add `getDisplayStreak(streak, todayKey): number` → the streak to **show** (if `lastDay` is neither today nor yesterday, show `0`).

### R02.9 Content schema and loader (`src/content/`)

- `phraseSchema.ts`: Zod schemas for a phrase and for the file `{ schemaVersion: 1, phrases: Phrase[] }`, declared with
  `satisfies z.ZodType<Phrase>`. Constraints: `id` matches `PHRASE_ID_PATTERN` (≤ 80 chars); `text` 3–120 chars, trimmed; `meaning` 10–300 chars; `example` 10–300 chars; `type` ∈ `PHRASE_TYPES`.
  File-level refinements: ids unique; normalized `text` unique (case/diacritic-insensitive).
- `phrases.json`: seed with the 12 entries listed in **Appendix A** (exactly as written).
- `loadPhrases.ts`: imports the JSON, parses it with the schema at module load, exports `phrases: readonly Phrase[]`. On failure throw an `Error` whose message lists every issue (path + message).

### R02.10 Content tooling (`scripts/`, run with `tsx`, relative imports only)

1. `scripts/validate-content.ts` (`pnpm validate:content`): reads `src/content/phrases.json`, validates with the **same** schema, prints **all** problems (index, id, message), then a summary:
   total, count per type, shortest/longest text. Exit code 1 on any error. Print a **warning** (exit 0) if fewer than 365 phrases exist
   ("fewer than 365 phrases: the daily card will repeat within a year"). Replace the R01 placeholder script.
2. `scripts/import-csv.ts` (`pnpm content:import <file.csv>`): imports a spreadsheet export.
   - Columns: `id` (optional), `phrase`, `type` (`proverb|saying|idiom`; also accept the Dutch words `spreekwoord|gezegde|uitdrukking`), `meaning`, `example`, `status`.
   - Only rows with `status` = `approved` are imported; others are counted and reported.
   - Id rules: a non-empty `id` column wins; else reuse the id of the **existing** phrase whose normalized text is identical; else `slugify(phrase)`; on a slug collision with a different phrase append `-2`, `-3`, …
     **Never change the id of an existing phrase.**
   - Output: rewrites `src/content/phrases.json` sorted by `id`, 2-space indent, trailing newline, then runs the same validation. Write nothing if validation fails.
   - Pure logic lives in `scripts/lib/importRows.ts` (`rowsToPhrases(rows, existing)`), the file I/O in the script. Use the `csv-parse` package (add as a dev dependency).
3. `scripts/print-today.ts` (`pnpm content:today`): prints today's phrase and the next 7 days (date, id, text), using the real clock **only in this script**.
4. `content/templates/phrases-template.csv`: header row plus two example rows (status `approved` and `draft`).
5. Add the three scripts to `package.json`.

### R02.11 Test utilities (`src/test/factories.ts`)

- `makePhrase(overrides?)`, `makePhrases(count, overridesFn?)` producing unique, valid phrases. All domain tests use these, not the real dataset.

## 6. Tests required (Vitest; Arrange–Act–Assert; no real clock, no real randomness)

- `date`: key formatting in local time, invalid dates, leap day, year boundary, DST transitions (construct dates explicitly), `addDays` across months.
- `random`: same seed → same sequence; different seeds differ; `shuffle` is a permutation and does not mutate.
- `slug`: diacritics (`ë`, `é`, `ï`), apostrophes, punctuation, length cap, idempotence.
- `dailyPick`: all guarantees listed in R02.4 (use a 7-item and a 365-item list).
- `practice`: type filter, empty types, count vs smaller pool, `'all'`, determinism per seed, different seeds differ, `parsePracticeSettings` (valid, missing, malformed, unknown type).
- `search`: diacritics-insensitive, multi-token, type filter, ordering, empty query.
- `progress`/`streak`: every transition, immutability (same reference when unchanged), uniqueness/sorting, streak sequences (consecutive, gap, same day twice, first ever, `getDisplayStreak`).
- `phraseSchema`: valid file; each constraint violated separately; duplicate id; duplicate normalized text.
- `loadPhrases.test.ts`: the real `phrases.json` is valid (this is the **only** test allowed to use the real dataset).
- `importRows`: id reuse, id generation, collisions, status filtering, Dutch type words, malformed rows reported.
- Coverage thresholds from R01 are now active and must pass (≥ 90% in `src/domain` and `scripts/lib`).

## 7. Acceptance criteria (run and report real output)

1. `pnpm check` and `pnpm test:coverage` pass; coverage report shows ≥ 90% for `src/domain` and `scripts/lib`.
2. `pnpm validate:content` prints a summary for the 12 seed phrases plus the "fewer than 365" warning, exit code 0.
3. Corrupt one field in `phrases.json` (scratch edit), confirm `pnpm validate:content` exits 1 listing the exact problem; revert.
4. `pnpm content:today` prints today and the next 7 days; run it twice and confirm identical output.
5. Import the template CSV (copy to a scratch file with 2 approved rows): confirm sorting, ids, and that existing ids are preserved. Revert the data afterwards.
6. ESLint domain-purity rules are active: a scratch `Math.random()` in `src/domain` fails lint. Revert.
7. No React/Firebase imports anywhere in `src/domain`.

## 8. Final report

List files created, coverage numbers, command outputs, deviations, and anything the human must decide.

---

## Appendix A — seed data (copy exactly; the human replaces it with the reviewed dataset later)

```json
{
  "schemaVersion": 1,
  "phrases": [
    {
      "id": "beter-ten-halve-gekeerd-dan-ten-hele-gedwaald",
      "text": "Beter ten halve gekeerd dan ten hele gedwaald",
      "type": "proverb",
      "meaning": "Het is verstandiger om halverwege van koers te veranderen dan een verkeerde weg helemaal af te maken.",
      "example": "Ik heb mijn studiekeuze herzien: beter ten halve gekeerd dan ten hele gedwaald."
    },
    {
      "id": "wie-niet-waagt-die-niet-wint",
      "text": "Wie niet waagt, die niet wint",
      "type": "proverb",
      "meaning": "Wie geen risico durft te nemen, kan ook niets bereiken.",
      "example": "Ze solliciteerde toch op die topbaan: wie niet waagt, die niet wint."
    },
    {
      "id": "al-doende-leert-men",
      "text": "Al doende leert men",
      "type": "proverb",
      "meaning": "Je leert een vaardigheid het best door het gewoon te doen en daarbij fouten te maken.",
      "example": "Ik had nog nooit een muur gestuukt, maar al doende leert men."
    },
    {
      "id": "wie-de-schoen-past-trekke-hem-aan",
      "text": "Wie de schoen past, trekke hem aan",
      "type": "proverb",
      "meaning": "Als een opmerking op jou van toepassing is, mag je die op jezelf betrekken.",
      "example": "Ik noem geen namen, maar wie de schoen past, trekke hem aan."
    },
    {
      "id": "de-kat-uit-de-boom-kijken",
      "text": "De kat uit de boom kijken",
      "type": "idiom",
      "meaning": "Eerst afwachten hoe een situatie zich ontwikkelt voordat je zelf een standpunt inneemt of actie onderneemt.",
      "example": "Op zijn nieuwe school keek hij eerst de kat uit de boom."
    },
    {
      "id": "iemand-in-de-maling-nemen",
      "text": "Iemand in de maling nemen",
      "type": "idiom",
      "meaning": "Iemand voor de gek houden.",
      "example": "Je neemt me toch niet in de maling met dat verhaal?"
    },
    {
      "id": "een-appeltje-met-iemand-te-schillen-hebben",
      "text": "Een appeltje met iemand te schillen hebben",
      "type": "idiom",
      "meaning": "Nog een onenigheid met iemand hebben die uitgepraat of opgelost moet worden.",
      "example": "Ik heb nog een appeltje met je te schillen over gisteravond."
    },
    {
      "id": "door-de-mand-vallen",
      "text": "Door de mand vallen",
      "type": "idiom",
      "meaning": "Betrapt worden op een leugen of bedrog, zodat de waarheid aan het licht komt.",
      "example": "Zijn smoes viel door de mand toen zijn baas de foto's zag."
    },
    {
      "id": "zo-gek-als-een-deur",
      "text": "Zo gek als een deur",
      "type": "saying",
      "meaning": "Heel erg gek of buitengewoon eigenzinnig.",
      "example": "Mijn buurman is zo gek als een deur, maar wel erg hartelijk."
    },
    {
      "id": "zo-arm-als-een-kerkrat",
      "text": "Zo arm als een kerkrat",
      "type": "saying",
      "meaning": "Heel erg arm; zonder geld of bezittingen.",
      "example": "Na de verbouwing was ze zo arm als een kerkrat."
    },
    {
      "id": "dat-is-andere-koek",
      "text": "Dat is andere koek",
      "type": "saying",
      "meaning": "Dat is een heel andere zaak, vaak omdat het gunstiger of anders uitpakt dan eerder genoemd.",
      "example": "Eerst wilde hij niet meewerken, maar nu hij betaald krijgt is het andere koek."
    },
    {
      "id": "hoe-later-op-de-avond-hoe-mooier-de-gasten",
      "text": "Hoe later op de avond, hoe mooier de gasten",
      "type": "saying",
      "meaning": "Grappig gezegd bij laat aangekomen gasten of een gezellige late avond, alsof de aanwezigen steeds aantrekkelijker worden.",
      "example": "Het werd laat op het feest, en hoe later op de avond, hoe mooier de gasten."
    }
  ]
}
```
