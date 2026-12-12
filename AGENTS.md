agents.md

AGENTS.md — Spreuken web app

Always-on instructions for the coding agent. Read this file completely before every task. If anything here conflicts with a requirement document or with the human's instruction, stop and ask.

1. Product

"Spreuken" is a mobile-first, installable web app (PWA) for learning Dutch proverbs (spreekwoorden), sayings (gezegden) and idioms (uitdrukkingen).

Features:

Daily card: a new phrase every day, shown as a flip card (front = phrase, back = meaning). Tap, click, Enter or Space flips it.
Browse: the full list, with search and type filter.
Practice (sandbox): choose one or more types and a count; phrases are selected randomly from the full list.
Login to keep progress (known phrases, favourites, streak). Simple and free.
Installable on phone and desktop (PWA), works offline after the first visit.

UI language: Dutch. Code, comments, commit messages and docs: English.

2. Hard constraints
Everything must run on free tiers. Firebase stays on the Spark plan: no Cloud Functions, no paid APIs. Never add a service that needs a credit card.
Store as little data as possible. The phrase list ships inside the app; the database holds only one small progress document per user (users/{uid}).
No analytics, ads, tracking cookies or third-party scripts.
Mobile first (design at 390 px wide), fully usable on desktop.
Accessibility: WCAG 2.2 AA is a requirement, not a nice-to-have.
No home-screen widgets and no push notifications in v1.
3. Stack

React 19 · TypeScript 6 (strict) · Vite 8 · Tailwind CSS 4 (CSS-first config via @tailwindcss/vite, no tailwind.config.js) · React Router (package react-router, data-router API) · Zod · Firebase JS SDK (modular; Auth + Firestore) · vite-plugin-pwa (version 1.3.0 or newer; older versions do not declare Vite 8 support) · Vitest + Testing Library · Playwright · ESLint (flat config) + Prettier · pnpm · GitHub Actions · Cloudflare static hosting.

Version policy

Install the current stable versions with pnpm add / pnpm add -D. Never hand-edit dependency versions in package.json.
The versions above are the targets at time of writing. If pnpm add resolves a different major, tell the human before continuing.
If a peer-dependency conflict appears, find a compatible release. Never use --legacy-peer-deps, --force or overrides to silence it; report instead.
pnpm may report ignored dependency build scripts. Review each one (pnpm approve-builds) and approve only what is clearly needed; never approve blanket.

Do NOT rely on memory for library APIs. Several libraries changed recently. Read the installed package's types (node_modules/<pkg>) and its official documentation (use a fetch/search tool if you have one). Never invent API names. If you cannot verify an API, stop and ask.

Things that changed and are commonly gotten wrong: React 19 (ref is a normal prop, no forwardRef; inert is a boolean prop), Tailwind 4 (@import "tailwindcss", @theme, @theme inline), ESLint flat config only, no baseUrl in tsconfig (use paths), React Router imports come from react-router.

4. Architecture (strict layering)

Dependency direction: domain ← content / data ← features ← app. Never the other way round.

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

Rules:

src/domain is pure: no React, no Firebase, no DOM, no Date.now(), no new Date() without arguments, no Math.random(). Time and randomness are injected. This is enforced by ESLint (see R01). Inside domain, use relative imports.
Features depend on ports in src/data (interfaces), never on Firebase directly. Adapters are chosen only in src/app/services.ts.
src/components never imports from features, data or app.
Phrase ids are immutable once published (user progress references them).
5. Code standards

TypeScript

No any (use unknown + Zod/narrowing). No non-null assertion !. No @ts-ignore; @ts-expect-error only with a reason comment.
No enum; use as const objects and union types. Use import type for types.
Explicit return types on exported functions. Prefer readonly and immutable updates.
Exhaustive switch with a never check. Discriminated unions for states (loading | ready | error).
Named constants instead of magic numbers/strings. Named exports only (default exports only for lazy route modules and config files).

Size and clarity

Functions ≤ ~40 lines, components ≤ ~150 lines, one exported component per file.
File names: PascalCase.tsx for components, camelCase.ts for modules, tests as *.test.ts(x) next to the code.
Comments explain why, not what. JSDoc on exported domain functions.

React

Function components only. Derive state instead of syncing it in effects. useEffect only for real side effects, always with cleanup.
No premature useMemo/useCallback. Stable keys. Controlled inputs.
Every async view handles loading, empty and error states.

Styling

Tailwind utilities using semantic design tokens only (no hex values or arbitrary pixel values in components).
Conditional classes via clsx. No inline style except for dynamic CSS variables.
Respect prefers-reduced-motion and prefers-color-scheme.

Strings and formatting

All user-visible Dutch text lives in src/i18n/nl.ts; never inline in components.
Format dates and numbers with Intl (nl-NL). <html lang="nl">.

Errors and security

Never swallow errors. Expected errors are typed results or are mapped to friendly Dutch messages; unexpected errors reach the ErrorBoundary.
No console.log in committed code (a tiny logger wrapper is allowed).
Validate all external data with Zod (localStorage, Firestore, JSON files).
Never use dangerouslySetInnerHTML. Never commit secrets. .env.local is git-ignored; only .env.example and .env.e2e are committed.

Dependencies: add only what the requirement lists, or what you can justify in one sentence in the commit message. Prefer platform features over libraries.

6. Testing standards
Test behaviour, not implementation. Testing Library queries by role/label/text; userEvent, not fireEvent.
Domain logic: unit tests with a fixed clock/seed; ≥ 90% coverage in src/domain.
Tests must not depend on the real phrase dataset. Use factories (src/test/factories.ts), except in the dedicated content-validity test.
No snapshot tests of large trees. No real sleeping; use fake timers or findBy*.
Every bug fix starts with a failing regression test.
7. Git and workflow rules
Conventional Commits (feat:, fix:, chore:, test:, docs:, refactor:). Small, focused commits.
Never push, never force, never rewrite history, never run deploy commands, never create/delete branches unless asked.
Agent protocol for every task:
Read this file and the requirement document completely.
Reply with a short numbered plan and any questions/ambiguities. Wait for the human to say "go".
Implement in small steps; run pnpm check after each logical step.
Verify every acceptance criterion and report results with real command output.
Commit.
Stop. Never start the next requirement document.
If a command fails, diagnose the root cause. Do not "fix" by weakening configuration: no disabling lint rules, loosening TypeScript, skipping tests, --force or --legacy-peer-deps. If still stuck after two attempts, stop and report.
No TODO comments, dead code or commented-out code. Out-of-scope observations go in the final report.
Commands must be cross-platform (no cp, rm, VAR=value cmd in package scripts).
8. Definition of done
pnpm check is green (typecheck, lint, format check, tests, content validation).
New logic has tests; no new warnings.
New UI reviewed for accessibility: roles, labels, focus order, contrast, ≥ 44×44 px touch targets, reduced motion.
README/docs updated when behaviour or commands change.
Commit(s) created.
Final report states: what was done, how it was verified (with output), and any deviation from the requirement.
