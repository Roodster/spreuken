# Spreuken

Mobile-first, installable web app (PWA) for learning Dutch (_Nederlands_, `nl`) and Flemish (_Vlaams_, `be`) proverbs (_spreekwoorden_), sayings (_gezegden_), and idioms (_uitdrukkingen_).

## Prerequisites

- **Node.js**: version matching [`.nvmrc`](./.nvmrc) (Node 26 LTS or newer)
- **pnpm**: version pinned in `packageManager` in [`package.json`](./package.json)
- **Git**

## Setup

Install dependencies:

```bash
pnpm install
```

Install Playwright browsers (required once before running end-to-end tests):

```bash
pnpm exec playwright install chromium webkit
```

Optionally copy `.env.example` to `.env.local` if you want to override environment variables locally. In default local mode (`VITE_BACKEND=local`, `VITE_AUTH_MODE=auto`), Spreuken runs in local-only guest mode with accounts turned off. Set `VITE_AUTH_MODE=mock` only for explicit local UI testing or Playwright E2E (`pnpm e2e`). To enable real external Email & Password accounts and Firestore cloud sync on the free Spark tier, follow [`docs/firebase-setup.md`](./docs/firebase-setup.md) and verify your `.env.local` with `pnpm validate:firebase`.

## Scripts

| Script                   | Description                                                                               |
| ------------------------ | ----------------------------------------------------------------------------------------- |
| `pnpm dev`               | Start the Vite development server                                                         |
| `pnpm build`             | Typecheck with `tsc -b` and build the production bundle                                   |
| `pnpm build:e2e`         | Typecheck and build the production bundle in `e2e` mode (`.env.e2e`)                      |
| `pnpm preview`           | Preview the built production bundle locally                                               |
| `pnpm typecheck`         | Run strict TypeScript project-reference typechecking (`tsc -b`)                           |
| `pnpm lint`              | Run ESLint across the repository                                                          |
| `pnpm lint:fix`          | Run ESLint and auto-fix issues where possible                                             |
| `pnpm format`            | Format all supported files with Prettier                                                  |
| `pnpm format:check`      | Verify formatting with Prettier without writing changes                                   |
| `pnpm test`              | Run unit and component tests once with Vitest                                             |
| `pnpm test:watch`        | Run Vitest in interactive watch mode                                                      |
| `pnpm test:coverage`     | Run Vitest with V8 code coverage reporting                                                |
| `pnpm e2e`               | Run Playwright end-to-end tests against the production build                              |
| `pnpm validate:content`  | Validate `src/content/phrases.json` and print a content summary                           |
| `pnpm validate:firebase` | Validate `.env.local` Firebase Spark config (values masked)                               |
| `pnpm content:build-csv` | Unify `data/*.csv` into a single master `content/phrases.csv` (Python 3)                  |
| `pnpm content:import`    | Merge approved rows (with optional `region`: `nl` / `be`) into `src/content/phrases.json` |
| `pnpm content:sync`      | Rebuild `content/phrases.csv`, import into `phrases.json`, and validate                   |
| `pnpm content:today`     | Print today's daily phrase and the schedule for the next 7 days                           |
| `pnpm check`             | Run `typecheck`, `lint`, `format:check`, `test`, and `validate:content`                   |
| `pnpm prepare`           | Install Husky Git hooks (runs automatically on `pnpm install`)                            |

## Project structure

Dependency direction: `domain` ← `content` / `data` ← `features` ← `app`.

```text
src/
├── app/          composition root: App, router, providers, services wiring, ErrorBoundary
├── config/       env.ts (Zod-validated environment)
├── content/      phrases.json, phrase schema, loader
├── data/         ports (interfaces) + adapters: local/, memory/, firebase/
├── domain/       PURE TypeScript: types, daily pick, practice selection, search, progress transitions, streak, dates, rng
├── features/     one folder per feature: today/, browse/, practice/, settings/, auth/, pwa/, theme/, progress/, clock/
├── components/   reusable presentational UI: ui/, layout/, FlipCard/ (no data access)
├── hooks/        generic hooks (no feature logic)
├── i18n/         nl.ts — ALL user-visible Dutch strings
├── lib/          small generic utilities (debounce, seed, safe storage)
├── styles/       tokens + base CSS
└── test/         setup, factories, renderWithProviders
scripts/          Node scripts (content validation/import). Use relative imports.
e2e/              Playwright tests
docs/             requirements, architecture
```

## Documentation

Project requirements live in [`docs/requirements/`](./docs/requirements/).
