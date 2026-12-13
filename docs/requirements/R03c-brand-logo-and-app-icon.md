# R03c — Brand Logo & App Icon Refresh ("Bold Blue S")

> **Before starting:** read `AGENTS.md` completely and follow its agent protocol (plan → wait for "go" → implement → verify → commit → stop).
> This document covers **only** R03c. R01–R04 and R03b ("Helder") must be complete (`pnpm check` and `pnpm e2e` green).
> Visual language is defined in R03b ("Helder") — reuse its semantic tokens, typography roles, elevation, and UI primitives; do **not** invent new colours, fonts, or one-off styles.
> **Where aesthetics and accessibility conflict, accessibility (WCAG 2.2 AA) wins.**

## 1. Goal

Replace the overlapping-cards placeholder mark in `Wordmark` and `public/favicon.svg` with a distinctive, cohesive **Spreuken** brand mark: a **modern, bold geometric capital `S` in Architectural Cobalt blue**, tailored strictly to the Helder light and dark design system. Extract a reusable `BrandMark` UI primitive, compose `Wordmark` from it, update `public/favicon.svg` to share the exact same vector geometry, and ensure the `64 × 64` master mark sits cleanly within the PWA maskable safe zone so R08 can generate raster app icons directly from it.

## 2. Preconditions

- `pnpm check` and `pnpm e2e` are green.
- R03b ("Helder" tokens in `src/styles/tokens.css`, `Wordmark` in `src/components/ui/Wordmark.tsx`, `SideRail` in `src/components/layout/SideRail.tsx`, dev workshop in `src/features/design/ComponentsSection.tsx`, and `public/favicon.svg`) is in place.

## 3. Out of scope

- Changing the mobile navigation layout — mobile continues to use the bottom `TabBar` without adding a new top mobile brand bar; `Wordmark` stays in the desktop `SideRail` and `/design` workshop.
- Adding new colour tokens, custom fonts, or changing existing Helder token hex values in `src/styles/tokens.css`.
- Generating raster PNG/ICO/maskable icons, configuring `vite-plugin-pwa`, or adding `manifest.webmanifest` / `apple-touch-icon` links (covered in **R08**).
- Any changes to domain logic (`src/domain/`), content (`src/content/`), routes, authentication, or progress sync.

---

## 4. Visual identity & brand mark specification

### 4.1 Design direction

The new Spreuken emblem translates Helder's *Modern Editorial Minimalism* into an unmistakable single-letter monogram:

- **Form:** A custom-drawn, **modern bold neo-grotesque capital `S`** rendered as a single closed vector `<path>` (filled shape, never a `<text>` element and never a thin hairline stroke).
- **Optical balance:** Heavy, confident stroke weight (~`7.5–8` units on a `64 × 64` grid, scaling to a crisp `~2 px` stroke at `16 × 16` favicon size), subtly narrower upper bowl than lower bowl so the glyph never looks top-heavy, clean angled terminal cuts, and generous open apertures that never plug shut at small sizes.
- **Container geometry:** Crisp rounded square matching Helder's precision geometry (`rx="16"` on the `64 × 64` master canvas = 25% corner radius; `rounded-md` / `rounded-sm` in UI sizes).
- **Future PWA readiness:** Every point of the bold `S` fits inside a radius of `≤ 21` units from the `(32, 32)` centre of the `64 × 64` canvas — comfortably inside the `25.6`-unit (80% diameter) circular safe zone required for maskable PWA icons in R08.

### 4.2 Colour combinations (strictly from Helder tokens)

Every colour used by the brand mark already exists in `src/styles/tokens.css`. No new tokens or off-palette hex values are introduced.

| Context | Ground / tile fill | Letterform (`S`) fill | Border / rim | Verified contrast |
|---|---|---|---|---|
| **In-app `BrandMark` — Light mode** | `--c-accent-soft` (`#edf2ff`) | `--c-accent` (`#2347c5`) | `1px` `--c-border` or subtle `color-mix` accent hairline | **6.75:1** (exceeds AA 4.5:1 & non-text 3:1) |
| **In-app `BrandMark` — Dark mode** | `--c-accent-soft` (`#17223a`) | `--c-accent` (`#7ea6ff`) | `1px` `--c-border` or subtle `color-mix` accent hairline | **6.62:1** (exceeds AA 4.5:1 & non-text 3:1) |
| **Standalone `public/favicon.svg`** | `#091124` (Helder `--c-on-accent` dark / deep midnight navy) | `#7ea6ff` (Helder `--c-accent` dark / luminous cobalt blue) | Inner `1.5px` stroke `#2347c5` (Helder `--c-accent` light) at `0.65` opacity | **7.86:1** (exceeds WCAG AAA 7:1) |

**Why this pairing works:**

1. **In-app (`BrandMark` & `Wordmark`):** Placing the bold Architectural Cobalt **S** (`--c-accent`) on `--c-accent-soft` keeps the letter itself unmistakably blue in both light and dark modes, harmonises seamlessly with the active `SideRail` nav pill (`bg-accent-soft text-accent`), and respects theme switching automatically with zero JS.
2. **Standalone (`public/favicon.svg`):** Browser tab bars and bookmark toolbars can be bright white, light grey, or dark slate regardless of the in-app theme toggle. A deep midnight-navy rounded square (`#091124`) with a luminous cobalt-blue bold **S** (`#7ea6ff`) and subtle `#2347c5` inner rim stands out crisply against both light and dark browser chrome while keeping the **S** unmistakably blue and 100% faithful to Helder's palette.

**Never do:** `<text>` elements inside SVGs, purple/neon "AI tech" gradients, drop-shadow filters inside the icon, pure `#000000` tile backgrounds, thin wireframe strokes (`stroke-width < 3` at `64 × 64`), or hardcoded hex values inside React components.

### 4.3 Master vector geometry (`viewBox="0 0 64 64"`)

Use this exact pre-verified vector path (bounding box `x: 16.4–47.4`, `y: 12–52`, optically centred on `(32, 32)`, max distance from centre `20.15 ≤ 25.6`) as the single source of truth for both `BrandMark` and `public/favicon.svg`:

```ts
export const BRAND_MARK_VIEWBOX = '0 0 64 64';

export const BRAND_MARK_PATH =
  'M 45.8 23.2 C 44.8 16.2 39.4 12 31.8 12 C 23.8 12 18.2 16.6 18.2 23.2 C 18.2 29.2 22.4 32.6 30.2 34.4 L 34.4 35.4 C 37.8 36.2 39.4 37.5 39.4 39.8 C 39.4 42.7 36.6 44.6 32.2 44.6 C 27.6 44.6 24.6 42.4 23.8 38.6 L 16.4 40 C 17.6 47.4 23.6 52 32.2 52 C 41.2 52 47.4 47 47.4 39.8 C 47.4 33.4 43.2 29.8 35.2 28 L 31 27 C 27.6 26.2 26.2 24.9 26.2 22.8 C 26.2 20.2 28.6 18.6 32 18.6 C 35.6 18.6 38.1 20.4 38.8 23.6 Z';
```

---

## 5. Requirements

### R03c.1 Reusable `BrandMark` component — `src/components/ui/BrandMark.tsx`

Create a dedicated presentational UI component (`≤ 80` lines, one exported component per file, no imports from `features/`, `data/`, or `app/`):

- Export constants `BRAND_MARK_VIEWBOX` and `BRAND_MARK_PATH` (matching §4.3 exactly).
- Export types and component:

```ts
export type BrandMarkSize = 'sm' | 'md' | 'lg';

export interface BrandMarkProps {
  readonly size?: BrandMarkSize;
  readonly decorative?: boolean;
  readonly label?: string;
  readonly className?: string;
}

export function BrandMark({
  size = 'md',
  decorative = false,
  label = nl.app.name,
  className,
}: BrandMarkProps): ReactElement;
```

- **Sizing (Tailwind 4 px grid, semantic tokens only — no arbitrary pixel literals or hex values):**
  - `sm`: `size-6` (`24 × 24 px`), `rounded-sm` (`6 px`)
  - `md`: `size-7` (`28 × 28 px`), `rounded-sm` (`6 px`)
  - `lg`: `size-12` (`48 × 48 px`), `rounded-md` (`10 px`)
- **Styling:**
  - Container: `bg-accent-soft text-accent border-border inline-flex shrink-0 items-center justify-center border` (subtle crisp hairline border framing the soft-cobalt well; bold **S** inherits `currentColor` from `text-accent`).
  - Inner `<svg>`: `viewBox={BRAND_MARK_VIEWBOX}`, `className="size-full"`, `fill="none"`, rendering `<path d={BRAND_MARK_PATH} fill="currentColor" />`.
- **Accessibility:**
  - When `decorative` is `true` (e.g. inside `Wordmark` where the visible `"Spreuken"` label sits immediately beside it): set `aria-hidden="true"` on the container/SVG and omit `role="img"` and `aria-label` so screen readers do not announce `"Spreuken Spreuken"`.
  - When `decorative` is `false` (standalone emblem): set `role="img"` and `aria-label={label}` on the `<svg>` (defaulting to `nl.app.name`, never hardcoded inline text).

### R03c.2 Updated `Wordmark` component — `src/components/ui/Wordmark.tsx`

Refactor `Wordmark` to compose `BrandMark` instead of inlining the legacy overlapping-cards SVG:

- Preserve the existing public API (`WordmarkSize = 'sm' | 'md'`, `WordmarkProps`, `Wordmark`) so `SideRail` and all callers remain backwards compatible without API churn.
- Render `<BrandMark size={size} decorative />` paired with `<span className={clsx('font-ui text-text font-semibold tracking-tight', isSmall ? 'text-sm' : 'text-base')}>{nl.app.name}</span>`.
- Maintain clean horizontal alignment (`inline-flex items-center gap-2.5`).
- Keep `src/components/layout/SideRail.tsx` and `src/components/layout/TabBar.tsx` layout unchanged (desktop `SideRail` continues to render `<Wordmark size="md" />`; mobile continues to use `TabBar` with no added top header).

### R03c.3 Standalone favicon — `public/favicon.svg` & `index.html`

Replace `public/favicon.svg` with the bold blue **S** master icon:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" role="img" aria-label="Spreuken">
  <rect width="64" height="64" rx="16" fill="#091124" />
  <rect
    x="1.5"
    y="1.5"
    width="61"
    height="61"
    rx="14.5"
    stroke="#2347c5"
    stroke-opacity="0.65"
    stroke-width="1.5"
  />
  <path
    d="M 45.8 23.2 C 44.8 16.2 39.4 12 31.8 12 C 23.8 12 18.2 16.6 18.2 23.2 C 18.2 29.2 22.4 32.6 30.2 34.4 L 34.4 35.4 C 37.8 36.2 39.4 37.5 39.4 39.8 C 39.4 42.7 36.6 44.6 32.2 44.6 C 27.6 44.6 24.6 42.4 23.8 38.6 L 16.4 40 C 17.6 47.4 23.6 52 32.2 52 C 41.2 52 47.4 47 47.4 39.8 C 47.4 33.4 43.2 29.8 35.2 28 L 31 27 C 27.6 26.2 26.2 24.9 26.2 22.8 C 26.2 20.2 28.6 18.6 32 18.6 C 35.6 18.6 38.1 20.4 38.8 23.6 Z"
    fill="#7ea6ff"
  />
</svg>
```

- Confirm `index.html` retains `<link rel="icon" type="image/svg+xml" href="/favicon.svg" />`.
- Do **not** alter the inline pre-paint theme script or `meta[name="theme-color"]` in `index.html`.
- Ensure zero references to the old overlapping-cards icon remain in `src/` or `public/`.

### R03c.4 Dev-only Design Workshop preview — `src/features/design/ComponentsSection.tsx`

Update the brand showcase row inside `src/features/design/ComponentsSection.tsx` (dev-only `/design` route) so reviewers can inspect the full mark family in both light and dark modes:

- Display `<BrandMark size="sm" />`, `<BrandMark size="md" />`, and `<BrandMark size="lg" />` alongside `<Wordmark size="sm" />` and `<Wordmark size="md" />`.
- Keep `ComponentsSection.tsx` strictly within Helder tokens and existing layout structure.

### R03c.5 Contrast & vector consistency guardrails

- Confirm `src/styles/tokens.contrast.test.ts` continues to enforce `--c-accent` on `--c-accent-soft` (≥ 4.5:1 in both light and dark modes).
- Add automated verification (see §6) that `public/favicon.svg` matches `BRAND_MARK_PATH` exactly, contains no `<text>` elements or external URLs, and meets WCAG AAA (≥ 7:1) contrast between its foreground (`#7ea6ff`) and tile ground (`#091124`).

---

## 6. Tests required

1. **`src/components/ui/BrandMark.test.tsx`** — unit, geometry, and `axe` tests:
   - Renders standalone mode with `role="img"` and accessible name `nl.app.name` (and supports custom `label`).
   - Renders decorative mode (`decorative={true}`) with `aria-hidden="true"` and no `role="img"`.
   - Renders `sm`, `md`, and `lg` sizes with the exact `BRAND_MARK_VIEWBOX` and `BRAND_MARK_PATH` and zero `<text>` elements.
   - Passes `expectNoAxeViolations` in both standalone and decorative modes.
   - **Favicon consistency & contrast check:** reads `public/favicon.svg` (via Node `fs.readFileSync` in Vitest or `?raw` import) and asserts:
     - `viewBox="0 0 64 64"` is present;
     - the `<path>` `d` attribute equals `BRAND_MARK_PATH` (single vector source of truth);
     - zero `<text>` tags and zero `http://` / `https://` references;
     - foreground `#7ea6ff` on ground `#091124` has WCAG contrast ratio ≥ 7:1.
2. **`src/components/ui/Wordmark.test.tsx`** — component & `axe` tests:
   - Renders `"Spreuken"` (`nl.app.name`) once as visible text (no duplicated accessible label from the embedded decorative `BrandMark`).
   - Renders the embedded `BrandMark` path inside `aria-hidden="true"` for both `size="sm"` and `size="md"`.
   - Passes `expectNoAxeViolations`.
3. **`src/components/layout/AppShell.test.tsx`** — extend existing test assertions:
   - Desktop `SideRail` renders the `Wordmark` with `"Spreuken"` and the bold `S` mark; mobile `TabBar` remains unchanged (no mobile top brand bar added).
4. **`e2e/shell.spec.ts`** — extend Playwright E2E coverage (mobile + desktop against production build):
   - Verifies `<link rel="icon" type="image/svg+xml" href="/favicon.svg">` is present in `<head>` and fetching `/favicon.svg` returns HTTP `200` with `image/svg+xml` content type and the bold `S` `<path>`.
   - On desktop viewports, verifies `SideRail` displays the `Wordmark` visibly in both light and dark themes with zero `@axe-core/playwright` violations.
   - Confirms mobile viewport (`320 px`) retains existing layout with zero horizontal overflow.

---

## 7. Acceptance criteria (run and report; the human verifies visual craft)

1. `pnpm check` (`typecheck`, `lint`, `format:check`, `test`, `validate:content`) passes with zero errors or warnings.
2. `pnpm build` succeeds cleanly and `dist/favicon.svg` contains the updated bold blue `S` SVG.
3. `pnpm e2e` passes across mobile and desktop projects with zero accessibility violations.
4. `BrandMark` and `public/favicon.svg` share the exact same `BRAND_MARK_PATH` vector geometry, contain zero `<text>` elements, and use strictly Helder palette colours.
5. Mobile layout (`AppShell` / `TabBar`) is completely unchanged.
6. **Human (visual review):**
   - Check the browser tab favicon (`16 × 16` / `32 × 32`) on both a light and a dark browser theme — the bold blue **S** on deep midnight navy is sharp, legible, and unmistakably **Spreuken**.
   - Inspect the desktop `SideRail` (`1440 px`) and dev `/design` workshop in both **light** and **dark** modes — the `BrandMark` (`sm`, `md`, `lg`) and `Wordmark` (`sm`, `md`) look crisp, well-proportioned, and harmonious with Helder's Architectural Cobalt accent.

---

## 8. Final report

Report all files created/updated, exact command outputs for `pnpm check`, `pnpm build`, and `pnpm e2e`, and any deviation from this document with rationale.
