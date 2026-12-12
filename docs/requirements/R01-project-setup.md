# R01 — Project setup, tooling and test infrastructure

> **Before starting:** read `AGENTS.md` completely and follow its agent protocol (plan → wait for "go" → implement → verify → commit → stop).
> This document covers **only** R01. Do not begin any other requirement.

## 1. Goal

Create a working, empty-but-production-grade project: scaffold, strict TypeScript, Tailwind 4, linting, formatting, unit-test and
end-to-end-test infrastructure, git hooks, CI, and a placeholder page. After R01 the human can run the app and see a page; all quality
gates run locally and in CI.

## 2. Preconditions (check first; stop and tell the human if any fails)

- Project root is the current working directory and already contains `AGENTS.md` and `docs/requirements/`.
- `node -v` is the current LTS or newer and satisfies the installed Vite's documented requirement.
- `pnpm -v` works (via Corepack) and `git --version` works.
- Report the three versions in your plan.

## 3. Out of scope

Any feature code, design tokens, routing, Firebase, PWA. Placeholder UI only.

## 4. Requirements

### R01.1 Scaffold

1. Scaffold into a temporary subfolder: `pnpm create vite@latest _scaffold --template react-ts`.
   If the command asks interactive questions you cannot answer, **stop** and give the human the exact command to run in a terminal.
2. Move the scaffold's files (including dotfiles) into the project root, **without overwriting** `AGENTS.md` or `docs/`. Delete `_scaffold/`.
3. Delete all Vite demo content: demo assets, `App.css`, demo logos, sample counter code.
4. Run `git init` if the folder is not yet a repository.

### R01.2 Package metadata

- `package.json`: `"name": "spreuken"`, `"private": true`, `"type": "module"`, pinned `"packageManager"` field written by Corepack
  (`corepack use pnpm@latest`), and an `"engines"` entry matching the Node major in `.nvmrc`.
- `.nvmrc` containing the Node LTS major version.

### R01.3 TypeScript

- Keep the template's split configs (`tsconfig.json` with references, `tsconfig.app.json`, `tsconfig.node.json`).
- Enable and keep: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`,
  `verbatimModuleSyntax`, `isolatedModules`.
- Path alias `@/*` → `src/*` using `compilerOptions.paths` **without `baseUrl`**. Configure the same alias for Vite using whichever mechanism
  the installed Vite version documents (a plain `resolve.alias` is acceptable).
- `tsconfig.node.json` must include: `vite.config.ts`, `playwright.config.ts`, `eslint.config.js`, `scripts/**/*.ts`.
- `tsconfig.app.json` includes `src` and excludes `scripts` and `e2e`. Add `e2e` to a node-side config or give it its own small tsconfig.

### R01.4 Dependencies (install with pnpm; do not hand-edit versions)

Runtime: `react`, `react-dom`, `react-router`, `zod`.

Dev: `typescript`, `vite`, `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite`, `vitest`, `@vitest/coverage-v8`, `jsdom`,
`@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `eslint`, `@eslint/js`, `typescript-eslint`,
`eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `eslint-plugin-jsx-a11y`, `eslint-config-prettier`, `globals`, `prettier`,
`prettier-plugin-tailwindcss`, `husky`, `lint-staged`, `tsx`, `@playwright/test`, plus the `@types/*` packages that are required.

Rules: if any package does not yet support the installed Vite/ESLint/TypeScript major, report it to the human instead of working around it.

### R01.5 Tailwind

- Use `@tailwindcss/vite` in `vite.config.ts`. No `tailwind.config.js`, no `postcss.config.js`.
- `src/styles/index.css` contains `@import "tailwindcss";` only (tokens come in R03). Import it from `src/main.tsx`.

### R01.6 ESLint (flat config, `eslint.config.js`)

- Base: `@eslint/js` recommended + `typescript-eslint` **type-aware** `recommendedTypeChecked` and `stylisticTypeChecked`
  (use the project service for type information), `react-hooks`, `react-refresh`, `jsx-a11y` recommended, `eslint-config-prettier` last.
- Additional rules (error): `@typescript-eslint/consistent-type-imports`, `@typescript-eslint/no-non-null-assertion`,
  `@typescript-eslint/switch-exhaustiveness-check`, `@typescript-eslint/no-floating-promises`, `@typescript-eslint/no-misused-promises`,
  `eqeqeq`, `no-console`, `@typescript-eslint/explicit-module-boundary-types`.
- Ignore: `dist`, `coverage`, `playwright-report`, `test-results`, `node_modules`.
- **Domain purity** (applies to `src/domain/**`): 
  - `no-restricted-imports` forbidding `react`, `react-dom`, `react-router`, `firebase`, `firebase/*`, `@/data/*`, `@/features/*`,
    `@/components/*`, `@/app/*`, with the message "src/domain must stay pure".
  - `no-restricted-properties` forbidding `Math.random` and `Date.now`.
  - `no-restricted-syntax` forbidding `new Date()` **without arguments** (selector `NewExpression[callee.name='Date'][arguments.length=0]`).
- Overrides: test files may use Testing Library/Vitest globals imports as needed; Node scripts (`scripts/**`) may use `console`.

### R01.7 Prettier and editor config

- `.prettierrc.json`: `singleQuote: true`, `trailingComma: "all"`, `printWidth: 100`, plugin `prettier-plugin-tailwindcss`.
- `.prettierignore` (dist, coverage, lockfile, generated files). `.editorconfig` (utf-8, lf, 2 spaces, final newline).

### R01.8 Vitest

- Configure Vitest inside `vite.config.ts` (`defineConfig` from `vitest/config`): `environment: 'jsdom'`, `globals: false`,
  `setupFiles: ['./src/test/setup.ts']`, `include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts']`, `css: false`,
  coverage via `v8` with `include: ['src/domain/**', 'scripts/lib/**']` and thresholds of 90% (lines, functions, branches, statements)
  — the thresholds only apply once those folders contain code (R02); make sure R01 stays green.
- `src/test/setup.ts`: registers `@testing-library/jest-dom` matchers for Vitest and ensures cleanup after each test.
- One real test: `src/app/App.test.tsx` renders `<App />` and asserts the Dutch heading is present.

### R01.9 Playwright

- `playwright.config.ts`: `testDir: 'e2e'`; projects: desktop Chromium, a mobile Chromium device (e.g. Pixel 7) and a mobile WebKit device (e.g. iPhone 14).
- `webServer`: builds with a dedicated mode and serves the **production build**: a `build:e2e` script that runs
  `tsc -b && vite build --mode e2e`, then `vite preview --port 4173 --strictPort`; `reuseExistingServer: !process.env.CI`.
- `.env.e2e` (committed): `VITE_BACKEND=local`.
- `e2e/smoke.spec.ts`: loads `/`, expects the document title and the main heading.
- Do not run `playwright install` automatically without telling the human: browsers are large downloads. Ask, then run
  `pnpm exec playwright install chromium webkit`.

### R01.10 Environment

- `src/config/env.ts`: parses `import.meta.env` with Zod into a typed, frozen `env` object. For now only `VITE_BACKEND: 'local' | 'firebase'`
  (default `'local'` in R01). Invalid configuration throws a clear error at startup.
- `src/vite-env.d.ts` typed accordingly. `.env.example` documents each variable. `.env*.local` is git-ignored.

### R01.11 Placeholder UI and `index.html`

- `index.html`: `<html lang="nl">`, `<title>Spreuken</title>`, meta description (Dutch), viewport
  `width=device-width, initial-scale=1, viewport-fit=cover`, `theme-color` meta, favicon placeholder.
- `src/main.tsx` renders `<App />` in `StrictMode`. `src/app/App.tsx` renders a centred, Tailwind-styled `<main>` with an `<h1>` "Spreuken"
  and a one-line Dutch subtitle. Strings are inline only for this placeholder; they move to `src/i18n/nl.ts` in R03.

### R01.12 Scripts (`package.json`, cross-platform)

| Script | Command |
|---|---|
| `dev` | `vite` |
| `build` | `tsc -b && vite build` |
| `build:e2e` | `tsc -b && vite build --mode e2e` |
| `preview` | `vite preview` |
| `typecheck` | `tsc -b` |
| `lint` / `lint:fix` | `eslint .` / `eslint . --fix` |
| `format` / `format:check` | `prettier --write .` / `prettier --check .` |
| `test` / `test:watch` / `test:coverage` | `vitest run` / `vitest` / `vitest run --coverage` |
| `e2e` | `playwright test` |
| `validate:content` | placeholder that prints "no content yet" and exits 0 (replaced in R02) |
| `check` | `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm validate:content` |

### R01.13 Git hooks

- Husky with a `pre-commit` hook running `lint-staged`. `lint-staged`: `eslint --fix` + `prettier --write` on staged TS/TSX; `prettier --write` on JSON/MD/CSS/HTML.
- Hooks must work on Windows, macOS and Linux.

### R01.14 CI and dependency hygiene

- `.github/workflows/ci.yml`: triggers on `push` and `pull_request`; steps: checkout, set up pnpm (version from `packageManager`),
  set up Node from `.nvmrc` with pnpm cache, `pnpm install --frozen-lockfile`, `pnpm check`, `pnpm build`, install Playwright browsers (chromium + webkit with system deps),
  `pnpm e2e`; upload the Playwright report as an artifact on failure. Use the **current major versions** of the official actions (look them up; do not guess).
  Set `permissions: contents: read` and a `concurrency` group that cancels superseded runs.
- `.github/dependabot.yml`: weekly updates for `npm` and `github-actions`, grouped minor/patch updates.
- `.gitignore`: `node_modules`, `dist`, `coverage`, `playwright-report`, `test-results`, `.env*.local`, OS/editor files.

### R01.15 Documentation

- `README.md` (developer-facing, English): what the project is, prerequisites, install, every script with a one-line description,
  folder overview (copy the tree from `AGENTS.md`), and a pointer to `docs/requirements/`.

### R01.16 Git

- Make small Conventional Commits (e.g. `chore: scaffold vite react-ts project`, `chore: configure eslint and prettier`, `test: add vitest and playwright setup`, `ci: add github actions workflow`).
  Do not push.

## 5. Tests required

- `App.test.tsx` (unit/component) and `e2e/smoke.spec.ts` (e2e) as described above.

## 6. Acceptance criteria (run and report real output)

1. `pnpm install` completes with no peer-dependency warnings that you ignored. Any ignored-build-script notices were reviewed individually.
2. `pnpm dev` starts; opening the printed URL shows the Tailwind-styled "Spreuken" page. *(Human check.)*
3. `pnpm check` exits 0.
4. `pnpm build` succeeds; `pnpm preview` serves the page.
5. `pnpm e2e` passes in all three Playwright projects.
6. Intentionally break a lint rule (e.g. add `any` in a scratch file or a `Math.random()` call in a scratch file under `src/domain/`), confirm `pnpm lint` fails, then remove it. Report this.
7. A commit attempt with a badly formatted staged file is auto-fixed by the pre-commit hook.
8. `git log --oneline` shows the Conventional Commits.
9. No Vite demo leftovers remain; no `tailwind.config.js`/`postcss.config.js`; no `baseUrl` in tsconfig.

## 7. Final report

List: installed versions of Node, pnpm, React, Vite, TypeScript, Tailwind, ESLint, Vitest, Playwright; commands run and their results;
any deviations and why; anything the human must do manually.
