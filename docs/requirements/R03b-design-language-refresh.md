# R03b — Design language "Helder", modern minimalist design system refresh

> **Before starting:** read `AGENTS.md` completely and follow its agent protocol (plan → wait for "go" → implement → verify → commit → stop).
> This document covers **only** R03b. R01–R04 must be complete (`pnpm check` and `pnpm e2e` green).
> **Where aesthetics and accessibility conflict, accessibility (WCAG 2.2 AA) wins.**

## 1. Goal

Replace the classical marble-and-parchment "Scultura" aesthetic from R03 with **"Helder"** — a clean, minimalistic, modern, professional, and stylish visual language with first-class light and dark modes. Update all design tokens, global styles, typography, UI primitives, `FlipCard`/`PhraseCard`, the responsive app shell, the dev-only design workshop, and the existing R04 screens so the entire application feels contemporary, crisp, and effortless to use on phone and desktop.

## 2. Preconditions

- `pnpm check` and `pnpm e2e` are green.
- R01–R04 are in place (`src/domain`, `src/content`, `src/styles`, `src/components`, `src/features`).

## 3. Out of scope

- Any changes to domain logic (`src/domain/`), phrase dataset (`src/content/`), routes or URL query parameter contracts, or storage keys (`spreuken:theme`, `spreuken:progress:v1`).
- Authentication, Firebase persistence, PWA manifest/service worker, or CSP setup (R05–R07).
- Adding analytics, external font CDNs, third-party scripts, or paid services.

---

## 4. Design philosophy — "Helder" (Modern Editorial Minimalism)

*Helder* (Dutch for *clear, crisp, lucid*) pairs the restraint of modern Dutch graphic design with the tactile craft of contemporary digital products. The phrase itself — never the chrome around it — is the centerpiece.

Six principles. Every screen and component must be defensible against them. Reviewers will use this list.

1. **Clarity over ornament.** Zero background textures, marble veins, SVG noise grain, cross-hatching, or ornamental diamonds. Every visual element exists to establish structure, hierarchy, or interaction.
2. **Surface and hairline hierarchy.** Depth comes from crisp `1px` borders (`--c-border`), subtle tonal steps (`bg` → `surface` → `surface-sub`), and whisper-soft ambient shadows (light mode) or subtle top-edge inner luminosity (dark mode). Never skeuomorphic bevels or carved recesses.
3. **Editorial typography as focal point.** Pair a refined, modern optical-size serif (**Newsreader**) for Dutch phrases, meanings, and examples with crisp geometric UI typography (**Inter**) for navigation, headings, controls, and uppercase micro-eyebrows.
4. **Restrained monochrome + one signature accent.** Clean architectural neutrals in light mode and sleek studio obsidian in dark mode, anchored by a single refined **Architectural Cobalt** accent (`--c-accent`). Secondary semantic hues (coral-crimson for favourites/streaks, emerald-teal for known/success, vermilion for errors) are used sparingly and purposefully.
5. **Precision geometry and a 4 px grid.** Crisp modern corner radii (`6px` / `10px` / `16px` / `20px` hero card; `9999px` for compact pills and badges) and Tailwind's clean 4 px spatial rhythm — replacing arches, keystones, and Fibonacci tokens.
6. **Calm, tactile motion.** Responsive micro-interactions (`140ms–200ms`) and a smooth, weighty `520ms` 3D card flip with subtle elevation lift. No sheen sweeps, no pointer spotlights, no letter-spacing gimmicks, and no bouncy springs.

**Palette story:** Crisp architectural alabaster (`#f8f9fb`) and pure elevated white (`#ffffff`) in light mode; deep slate-obsidian (`#0b0d11`) and lifted graphite (`#13161d`) in dark mode — never muddy brown, never harsh `#000000`. One signature **Architectural Cobalt** (`#2347c5` / `#7ea6ff`) marks primary actions, focus rings, and active navigation. Warm **Editorial Crimson** (`#be2545` / `#f47a8e`) marks favourites and streaks.

**Never do:** marble/paper/noise textures, skeuomorphic inset bevels or incised `text-shadow`, arch-shaped cards, keystone badges, gold hairline ornaments, cross-hatch fills, heavy glassmorphism/backdrop-blur chrome, purple/neon "AI tech" gradients, pure `#000000` dark surfaces, emojis, stock illustrations, bouncy springs, or low-contrast grey-on-grey text.

---

## 5. Requirements

### R03b.1 Dependencies (update with pnpm)

- Remove legacy font packages: `pnpm remove @fontsource-variable/cormorant-garamond @fontsource-variable/cinzel`.
- Add modern editorial serif: `pnpm add @fontsource-variable/newsreader`.
- Retain `@fontsource-variable/inter`, `clsx`, `lucide-react`.
- Update `src/styles/fonts.css` to self-host **Latin subsets only** (verify Dutch diacritics `ë ï é è ü ö` render cleanly) with `font-display: swap`:
  - `Newsreader Variable` — normal and italic variable `.woff2` files (verify exact filenames and `font-weight` / `font-optical-sizing` axes inside `node_modules/@fontsource-variable/newsreader/` before writing `@font-face` rules).
  - `Inter Variable` — normal variable `.woff2` file (retain existing verified Latin file).
- Zero remote font requests anywhere.

### R03b.2 Design tokens — `src/styles/tokens.css`

Single source of truth. Colours use `light-dark()` so each token declares its light and dark value on one line. Theme control remains:

```css
:root {
  color-scheme: light dark;
}
:root[data-theme='light'] {
  color-scheme: light;
}
:root[data-theme='dark'] {
  color-scheme: dark;
}
```

#### Colour tokens (copy exactly; format `light-dark(<light>, <dark>)`)

| Token | Light | Dark | Role |
|---|---|---|---|
| `--c-bg` | `#f8f9fb` | `#0b0d11` | page canvas |
| `--c-surface` | `#ffffff` | `#13161d` | elevated cards, bars, panels |
| `--c-surface-sub` | `#f0f2f6` | `#1a1f29` | subtle wells, tracks, hover fills, badges |
| `--c-border` | `#e3e7ef` | `#262c38` | structural 1 px hairlines and dividers |
| `--c-border-strong` | `#6d7586` | `#7c8699` | functional input outlines & icons at rest (≥ 3:1) |
| `--c-text` | `#0f141e` | `#f2f4f8` | primary text (≥ 7:1 on all grounds) |
| `--c-text-muted` | `#50596b` | `#9ca5b8` | secondary text, labels, hints (≥ 4.5:1) |
| `--c-accent` | `#2347c5` | `#7ea6ff` | primary action, links, active nav, focus ring |
| `--c-accent-hover` | `#1b3aa8` | `#9cbcff` | primary hover |
| `--c-accent-pressed` | `#152e8a` | `#6593ff` | primary pressed |
| `--c-on-accent` | `#ffffff` | `#091124` | text/icon on accent fill |
| `--c-accent-soft` | `#edf2ff` | `#17223a` | subtle tinted background for active nav & selected chips |
| `--c-warm` | `#be2545` | `#f47a8e` | favourite heart, streak accent |
| `--c-success` | `#0d7458` | `#3dd6a3` | known status, success feedback |
| `--c-danger` | `#c22525` | `#ff7b7b` | errors, destructive actions |
| `--c-card-back` | `#f3f5f9` | `#171c26` | flip card back surface (quiet tonal contrast) |
| `--c-card-back-text` | `#0f141e` | `#f2f4f8` | primary text on card back (≥ 7:1) |
| `--c-card-back-muted` | `#4a5365` | `#9ca5b8` | secondary text & example on card back (≥ 4.5:1) |
| `--shadow-rgb` | `rgb(15 20 30)` | `rgb(0 0 0)` | ambient shadow base (used via `color-mix`) |
| `--rim-rgb` | `rgb(255 255 255)` | `rgb(255 255 255)` | top-edge inner luminosity in dark mode (via `color-mix`) |

Every hex pair above is pre-verified against WCAG 2.2 AA/AAA targets. **The automated contrast test in §6 must enforce all pairs in both modes.** If any pair ever needs adjustment, adjust lightness minimally while keeping hue and report the change.

#### Elevation and shadows

Define subtle, clean elevation tokens using `color-mix(in srgb, ...)`. No directional bevels or inset stone shadows.

- **Light mode (whisper-soft ambient depth):**
  - `--elev-sm`: `0 1px 2px color-mix(in srgb, var(--shadow-rgb) 5%, transparent)`
  - `--elev-md`: `0 1px 2px color-mix(in srgb, var(--shadow-rgb) 4%, transparent), 0 6px 16px -4px color-mix(in srgb, var(--shadow-rgb) 8%, transparent)`
  - `--elev-lg`: `0 2px 4px color-mix(in srgb, var(--shadow-rgb) 4%, transparent), 0 18px 40px -10px color-mix(in srgb, var(--shadow-rgb) 12%, transparent)`
- **Dark mode (crisp top-edge rim luminosity + deeper ambient grounding):**
  - Apply via `:root[data-theme='dark']` and `@media (prefers-color-scheme: dark) { :root:not([data-theme='light']) { ... } }`:
  - `--elev-sm`: `inset 0 1px 0 color-mix(in srgb, var(--rim-rgb) 5%, transparent), 0 1px 2px color-mix(in srgb, var(--shadow-rgb) 35%, transparent)`
  - `--elev-md`: `inset 0 1px 0 color-mix(in srgb, var(--rim-rgb) 6%, transparent), 0 8px 22px -6px color-mix(in srgb, var(--shadow-rgb) 50%, transparent)`
  - `--elev-lg`: `inset 0 1px 0 color-mix(in srgb, var(--rim-rgb) 8%, transparent), 0 22px 48px -12px color-mix(in srgb, var(--shadow-rgb) 65%, transparent)`

#### Typography tokens

```css
--font-editorial: 'Newsreader Variable', 'Newsreader', 'Iowan Old Style', Georgia, serif;
--font-ui: 'Inter Variable', 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif;
```

(Verify the exact registered family names from the installed Fontsource packages.)
Keep fallback stacks metric-close (target CLS < 0.1).

Semantic text roles (implemented as Tailwind `@utility` classes in `src/styles/base.css`):

| Role | Family / weight | Size | Notes |
|---|---|---|---|
| `t-display` | editorial 500 | `clamp(1.75rem, 8cqi, 2.75rem)` | `font-optical-sizing: auto`, lh `1.14`, tracking `-0.02em`, `text-wrap: balance`, `hyphens: auto`, `overflow-wrap: break-word` |
| `t-display-lg` | editorial 500 | `clamp(1.875rem, 8.8cqi, 2.875rem)` | short phrases (≤ 26 chars); lh `1.12`, tracking `-0.022em` |
| `t-display-md` | editorial 500 | `clamp(1.5rem, 7.2cqi, 2.25rem)` | medium phrases (27–52 chars); lh `1.16`, tracking `-0.018em` |
| `t-display-sm` | editorial 500 | `clamp(1.25rem, 6cqi, 1.75rem)` | long phrases (> 52 chars); lh `1.22`, tracking `-0.012em` |
| `t-title` (page H1) | ui 600 | `clamp(1.625rem, 4.5vw, 2.125rem)` | lh `1.15`, tracking `-0.03em`, `text-wrap: balance` |
| `t-heading` (section H2/H3) | ui 600 | `1.125rem` | lh `1.3`, tracking `-0.015em` |
| `t-reading` (meaning, examples, list phrases) | editorial 400 | `1.25rem` | `font-optical-sizing: auto`, lh `1.5`, `hyphens: auto`, `overflow-wrap: break-word`; **never below 1.125rem** |
| `t-eyebrow` (eyebrows, section labels, badges) | ui 600 | `0.75rem` | uppercase, tracking `0.08em`, lh `1.3`, `--c-text-muted` |
| `t-ui` (controls, body copy, forms) | ui 400/500 | `0.9375rem` | lh `1.5`; form inputs **16 px (`1rem`) minimum** to prevent iOS zoom |
| `t-ui-sm` (tab labels, meta, counters) | ui 500 | `0.75rem` | lh `1.35`, never smaller |

#### Shape, motion, layers, layout

- **Spacing:** Use Tailwind's standard 4 px scale (`gap-2`, `gap-3`, `gap-4`, `gap-6`, `gap-8`, `p-4`, `p-6`, etc.). Remove `--spacing-f1` through `--spacing-f7`. Interactive targets ≥ `44 × 44 px` remain mandatory everywhere.
- **Radii:** `--radius-sm: 6px`, `--radius-md: 10px`, `--radius-lg: 16px`, `--radius-card: 20px`, `--radius-pill: 9999px`.
- **Motion:** `--ease-standard: cubic-bezier(0.2, 0.8, 0.2, 1)`; `--dur-fast: 140ms`; `--dur-base: 200ms`; `--dur-enter: 320ms`; `--dur-flip: 520ms`.
- **Layers:** `--z-card: 10`, `--z-sticky: 20`, `--z-nav: 30`, `--z-dialog: 40`, `--z-toast: 50`.
- **Layout:** `--gutter: clamp(1rem, 4vw, 2rem)`; `--nav-h: 4rem`; `--rail-w: 15.5rem`; `--content-max: 68rem`.

#### Tailwind mapping

Map all semantic tokens via `@theme inline` in `src/styles/tokens.css`:

- Colours: `--color-bg`, `--color-surface`, `--color-surface-sub`, `--color-border`, `--color-border-strong`, `--color-text`, `--color-text-muted`, `--color-accent`, `--color-accent-hover`, `--color-accent-pressed`, `--color-on-accent`, `--color-accent-soft`, `--color-warm`, `--color-success`, `--color-danger`, `--color-card-back`, `--color-card-back-text`, `--color-card-back-muted`.
- Fonts: `--font-editorial`, `--font-ui`.
- Shadows: `--shadow-elev-sm`, `--shadow-elev-md`, `--shadow-elev-lg`.
- Radii: `--radius-sm`, `--radius-md`, `--radius-lg`, `--radius-card`, `--radius-pill`.
- Easing: `--ease-standard`.

Components may reference motion/layout variables via Tailwind CSS-variable shorthand (e.g. `duration-(--dur-flip)`, `w-(--rail-w)`). **No hex values, no arbitrary pixel colours/widths, and no legacy Scultura tokens in component code.**

### R03b.3 Global styles — `src/styles/base.css` (imported after Tailwind and tokens)

1. **Ground:** `html` and `body` use `--c-bg`, `--c-text`, `--font-ui`, smooth font rendering. **Remove `body::before` completely** (zero SVG noise, zero veins, zero vignette).
2. **Focus:** `:focus-visible { outline: 2px solid var(--c-accent); outline-offset: 2px; }` for every interactive element. Never remove outlines without replacement.
3. **Selection:** `::selection` uses `color-mix(in srgb, var(--c-accent) 18%, transparent)`.
4. **Scrollbars:** `scrollbar-width: thin; scrollbar-color: var(--c-border-strong) transparent`.
5. **Dutch typography:** `html { lang="nl" }` in markup; `hyphens: auto` and `overflow-wrap: break-word` on editorial utilities so long Dutch compounds never overflow.
6. **Reduced motion (`prefers-reduced-motion: reduce`):** collapse `--dur-fast`, `--dur-enter`, `--dur-flip` to `1ms`, keep `--dur-base` at `150ms`; flip becomes a `150ms` opacity cross-fade with zero 3D transform; disable all entry/pulse animations.
7. **More contrast (`prefers-contrast: more`):** map `--c-border` → `--c-border-strong`, replace ambient elevation shadows with `0 0 0 1px var(--c-border-strong)` so every surface boundary stays sharp.
8. **Forced colours (`forced-colors: active`):** card faces, surfaces, and controls render a visible `1px solid CanvasText` border with `box-shadow: none`; icons use `currentColor`; focus outlines use `Highlight`.
9. **Performance:** animate only `transform` and `opacity`. Card faces use `contain: layout paint`. Long browse lists keep `.list-virtual-item` (`content-visibility: auto; contain-intrinsic-size: auto 5.5rem`).
10. **Interaction utility:** `@utility press` provides crisp, subtle tactile press (`transition-property: transform, background-color, border-color, color, box-shadow; transition-duration: var(--dur-fast); transition-timing-function: var(--ease-standard); &:active:not(:disabled) { transform: scale(0.985); }`). Remove legacy `relief-*`, `recess`, `hatch`, `incised`, `rounded-arch`, `marble-card-front`, `paper-card-back`, `flip-sheen`, `pointer-light-layer`, and `animate-letters-settle`.

### R03b.4 Theme system and favicon — `src/features/theme/`, `index.html`, `public/favicon.svg`

- Retain the exact `ThemeProvider` / `useTheme()` contract (`preference: 'system' | 'light' | 'dark'`, `resolved: 'light' | 'dark'`, `setPreference`) and `spreuken:theme` storage key.
- Update `<meta name="theme-color">` values in both `index.html` (initial meta tag + pre-paint inline script) and `ThemeProvider.tsx` to the new canvas tokens:
  - Light: `#f8f9fb`
  - Dark: `#0b0d11`
- Update `public/favicon.svg` to a crisp minimal rounded square (`#0f141e` fill, subtle architectural card/monogram mark in `#f2f4f8` with a small `#7ea6ff` accent corner or clean geometric `S`) matching the new `Wordmark`.

### R03b.5 Internationalisation of strings — `src/i18n/nl.ts`

- Keep all user-facing Dutch copy from R03 and R04 unchanged so user experience and behaviour tests remain intact.
- Remove any "Bottega" references in the dev-only design workshop (e.g. title **"Ontwerpsysteem"** / eyebrow **"Helder"**).

### R03b.6 Icons

- `lucide-react` only, imported per icon (tree-shaken), `strokeWidth={1.75}`, `aria-hidden="true"` unless sole control content (in which case the control has an accessible name).
- Modernised navigation icons (verified in installed `lucide-react`):
  - Vandaag: `Sun`
  - Alle: `BookOpen` (replaces `Landmark`)
  - Oefenen: `Layers` (replaces `Hammer`)
  - Instellingen: `SlidersHorizontal`
- Supporting icons: `Flame` (streak), `RotateCw` (subtle card-flip cue), `Heart`, `Check`, `X`, `Search`, `ChevronLeft`, `ChevronRight`, `Monitor`, `Moon`.
- Custom inline SVG is limited to the minimal `Wordmark` monogram (1.75 stroke / clean geometry).

### R03b.7 Components — `src/components/ui/`

Common rules: React 19 (`ref` as normal prop), `clsx`, semantic tokens only, minimum `44 × 44 px` touch target, visible `:focus-visible`, crisp `1px` borders, subtle `press` feedback.

1. **`Button`** — `rounded-md` (`10px`), `t-ui font-medium` (never uppercase inscription).
   - `primary`: `bg-accent text-on-accent shadow-elev-sm hover:bg-accent-hover active:bg-accent-pressed`.
   - `secondary`: `bg-surface text-text border border-border-strong/50 shadow-elev-sm hover:bg-surface-sub`.
   - `ghost`: `bg-transparent text-text-muted hover:bg-surface-sub hover:text-text`.
   - Sizes: `md` (`min-h-11 px-4`), `lg` (`min-h-13 px-5`).
   - Props preserved: `loading` (spinner + `aria-busy`, disabled), `iconStart`, `iconEnd`, `fullWidth`.
   - Disabled: `opacity-45 cursor-not-allowed shadow-none` with muted styling (no hatch pattern).
2. **`IconButton`** — `44 × 44 px` (`size-11`), `rounded-md`, required `label` (`aria-label`), `ghost` (`hover:bg-surface-sub text-text-muted hover:text-text`) and `secondary` (`bg-surface border border-border shadow-elev-sm hover:bg-surface-sub text-text`) variants.
3. **`ToggleChip`** — `aria-pressed` button, `rounded-pill`, `min-h-11 px-3.5`.
   - Unselected: `bg-surface border border-border text-text-muted hover:border-border-strong hover:text-text`.
   - Selected: `bg-accent-soft border border-accent text-accent font-medium` + `Check` icon (colour is never the sole indicator).
4. **`SegmentedControl`** — preserves `role="radiogroup"`, roving tabindex, arrow + Home/End keyboard navigation.
   - Outer track: `inline-flex rounded-lg bg-surface-sub p-1 border border-border`.
   - Selected option: elevated crisp segment (`rounded-md bg-surface text-text font-medium shadow-elev-sm`).
   - Unselected option: `rounded-md text-text-muted hover:text-text`.
5. **`TextField`** — visible `<label>` above (`t-ui font-medium text-text`), crisp input wrapper (`rounded-md border border-border-strong/60 bg-surface min-h-12 text-base` — 16 px min — `focus-within:border-accent`), optional search icon + clear `IconButton`, `aria-describedby` for hint/error, error state uses `border-danger` + `text-danger` with icon and `role="alert"`.
6. **`Dialog`** — native `<dialog>` + `showModal()`, focus trap & restore, Esc handling, non-destructive backdrop click.
   - Backdrop: `color-mix(in srgb, var(--shadow-rgb) 55%, transparent)`.
   - Panel: `rounded-card bg-surface border border-border shadow-elev-lg text-text p-6` — **no top hatch band**.
   - Entry: subtle fade + scale (`0.97 → 1`, `--dur-enter`).
7. **`StatusMessage` / `Toast`** — preserves `role="status"` (`aria-live="polite"`) and `role="alert"`, auto-dismiss ≥ 6 s paused on hover/focus, safe-area positioning above tab bar.
   - Clean floating pill/card: `rounded-lg bg-surface border border-border shadow-elev-md px-4 py-3` with a crisp semantic status icon (`accent` / `success` / `danger`).
8. **`Skeleton`** — clean `rounded-md bg-surface-sub` with a subtle opacity pulse (`1.6s ease-in-out infinite`, static under `prefers-reduced-motion`).
9. **`ProgressBar`** — sleek `h-2 w-full rounded-pill bg-surface-sub overflow-hidden`, solid `bg-accent rounded-pill` fill driven by `scale-x-(--progress-ratio)` (no hatch texture); preserves `role="progressbar"` and `aria-value*`.
10. **`TypeBadge`** (replaces `Keystone`) — compact, refined label pill (`inline-flex items-center rounded-pill bg-surface-sub border border-border px-2.5 py-1 t-eyebrow text-text-muted`). Phrase types remain distinguished by Dutch label text, never colour alone. Remove `Keystone.tsx`.
11. **`Divider`** (replaces `Ornament`) — simple, quiet `<hr aria-hidden="true" className="border-0 border-t border-border" />` (or inline utility where appropriate). Remove `Ornament.tsx` and all gold diamond SVGs.
12. **`Surface`** — variants `elevated` (`bg-surface border border-border shadow-elev-sm rounded-lg`), `subtle` (`bg-surface-sub border border-border rounded-lg`), `plain` (`bg-surface border border-border rounded-lg`).
13. **`Wordmark`** — clean, minimal geometric monogram (two overlapping minimalist card silhouettes or a crisp geometric `S` mark inside a `rounded` square, `28 × 28 px` `md` / `22 × 22 px` `sm`, `bg-accent` or `text-accent`) paired with `"Spreuken"` in `font-ui font-semibold tracking-tight text-text` (sentence case, never all-caps Roman).
14. **`EmptyState`** — clean centered panel (`rounded-card border border-dashed border-border-strong/50 bg-surface px-6 py-10 text-center`), crisp `t-heading`, muted `t-ui` description, optional action `Button`. No outer hatch wrapper.
15. **`StreakBadge`** (replaces `TallyStreak` visuals; keep the accessible contract and `0`-day hidden behaviour) — compact, stylish pill (`inline-flex items-center gap-1.5 rounded-pill bg-surface border border-border px-3 py-1.5 shadow-elev-sm`) displaying a `Flame` icon (`size={16}`, `text-warm`) and the streak count in `t-ui-sm font-semibold text-text tabular-nums` plus short label (`nl.today.streakShort` or screen-reader `nl.today.streakLabel(days)`). Subtle scale-in on `animateNew` (skipped under reduced motion). Remove the hand-drawn SVG chisel strokes.
16. **`VisuallyHidden`** — unchanged.

### R03b.8 `FlipCard` and `PhraseCard` — `src/components/FlipCard/`

**`FlipCard` (generic, controlled)**

```ts
export type FlipCardSize = 'hero' | 'compact';

export interface FlipCardProps {
  readonly flipped: boolean;
  readonly onFlippedChange: (next: boolean) => void;
  readonly front: ReactNode;
  readonly back: ReactNode;
  readonly label: string;
  readonly announceFront: string;
  readonly announceBack: string;
  readonly size?: FlipCardSize; // default 'compact'
  readonly className?: string;
}
```

Structure and behaviour (all required):

- **3D flip (Safari-safe):** outer stage with `perspective: 1400px` and `container-type: inline-size`; inner `.flip-body` with `transform-style: preserve-3d` rotates `0 → 180deg` on Y over `--dur-flip` (`520ms`) with `--ease-standard`. Both faces share `grid-area: 1 / 1` so height tracks the taller face with zero clipping at 200% zoom. Faces use `backface-visibility: hidden` + `-webkit-backface-visibility: hidden`; back face pre-rotated `180deg`. Never put `overflow`, `filter`, `opacity < 1`, `mix-blend-mode`, `clip-path`, or `mask` on `.flip-body` or its direct wrapper; round corners (`rounded-card`) on the faces themselves.
- **Shadow lift:** separate non-rotating `.flip-shadow-layer` behind the card carries `shadow-elev-lg` and subtly scales (`1.02`) and softens mid-flip, then settles.
- **No gimmicks:** remove the diagonal sheen overlay and the `pointermove` spotlight listener.
- **Interaction & accessibility:** full-card `<button>` overlay with static accessible name (`label`), `aria-pressed={flipped}`, click/tap/Enter/Space support. Hidden face has `inert` and `aria-hidden="true"`. Visually hidden `aria-live="polite"` region announces `announceFront`/`announceBack` only after user-initiated flips (silent on initial render). Interactive controls (known, favourite) remain outside the card.
- **Reduced motion:** no rotation; faces cross-fade in `≤ 150ms`.
- **Proportions:** both sizes use crisp `rounded-card` (`20px`) corners (no arch). Width `min(100%, 27rem)`; `hero` uses `min-aspect` `4 / 5` on mobile (generous editorial framing), `compact` uses `4 / 3` (or `5 / 4`) so detail and practice cards feel balanced on both mobile and desktop.

**`PhraseCard` (domain-aware)**

```ts
export interface PhraseCardProps {
  readonly phrase: Phrase;
  readonly flipped: boolean;
  readonly onFlippedChange: (next: boolean) => void;
  readonly size?: FlipCardSize;
  readonly showHint?: boolean;
  readonly animateEntry?: boolean;
  readonly className?: string;
}
```

- **Front (Editorial Card):** `bg-surface border border-border rounded-card` with generous padding (`p-6 sm:p-8`), clean vertical flex distribution:
  - Top: `TypeBadge` aligned top-left (giving calm asymmetric editorial poise).
  - Center: the Dutch phrase in `Newsreader` (`t-display-lg|md|sm` via `getPhraseSizeClass`), `text-text`, centered or cleanly left-aligned (choose centered for balance across short and long phrases), **zero `text-shadow`**.
  - Bottom: quiet hint row (`t-ui-sm text-text-muted inline-flex items-center gap-1.5`) with `RotateCw` (`size={14}`) + `nl.card.hintTouch` / `nl.card.hintPointer` (via `usePointerKind()`), hidden when `showHint` is false. No bottom hatch strip.
- **Back (Meaning & Example):** `bg-card-back border border-border rounded-card` with generous padding (`p-6 sm:p-8`), clean left-aligned editorial stack — no inner frame, no crop marks, no parchment texture:
  - Top meta: compact `TypeBadge` or subtle muted phrase title (`t-ui-sm text-card-back-muted`) for context.
  - Section 1: Eyebrow `"Betekenis"` (`t-eyebrow text-accent`), meaning in `t-reading text-card-back-text`.
  - Clean `1px` hairline (`border-t border-border`).
  - Section 2: Eyebrow `"Voorbeeld"` (`t-eyebrow text-card-back-muted`), example in italic `t-reading text-card-back-muted`.
  - If text grows taller than the minimum aspect, the card expands cleanly (never scrolls internally).
- **Entry choreography:** subtle `8px` rise + fade (`--dur-enter`, `320ms`), skipped under reduced motion. No letter-spacing animation.

### R03b.9 App shell — `src/components/layout/`

- **`AppShell`**: skip link ("Ga naar de inhoud") as the first focusable element; `<main id="main" tabIndex={-1}>`; centered content column `max-w-(--content-max)` with horizontal padding `--gutter`; `min-h-dvh`; honours `env(safe-area-inset-*)` on all sides; bottom clearance = nav height + safe area + `1.5rem` on `< lg`.
- **Mobile / tablet (`< lg`) — `TabBar`**: clean fixed bottom bar (`bg-surface border-t border-border`, zero heavy shadow). Four destinations (`min-w-16 min-h-14`), icon (`size={20}`, `strokeWidth={1.75}`) + label (`t-ui-sm`). Active item: `text-accent` with a compact rounded pill highlight (`bg-accent-soft rounded-pill h-7 w-12`) behind the icon (replacing the recessed arch niche); `aria-current="page"`.
- **Desktop (`≥ lg`) — `SideRail`**: fixed left navigation rail (`w-(--rail-w)`), `bg-surface border-r border-border`.
  - Top: `Wordmark` with clean breathing room.
  - Middle: vertical `<nav aria-label={nl.nav.label}>` with sleek `rounded-md px-3 min-h-11 gap-3` items. Active item: `bg-accent-soft text-accent font-medium`. Inactive: `text-text-muted hover:bg-surface-sub hover:text-text`.
  - Footer: subtle `border-t border-border pt-4` with `nl.app.tagline` in `t-ui-sm text-text-muted`.
- **`PageHeader`**: clean vertical stack (`gap-1.5`): eyebrow (`t-eyebrow`), `<h1>` (`t-title text-text`, `tabIndex={-1}` for route focus management), optional subtitle (`t-ui text-text-muted max-w-xl`). **No ornament beneath.**

### R03b.10 Refreshing existing R04 screens (`src/features/`)

Update every existing screen to use Helder tokens and components exclusively while preserving all R04 functionality, keyboard accessibility, and URL/state contracts:

1. **Today (`/`) — `src/features/today/TodayPage.tsx`**:
   - Desktop (`≥ lg`): clean balanced two-column grid (`lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]`, generous `gap-10`) with hero `PhraseCard` (`size="hero"`) on the left and header + `StreakBadge` + post-flip `PhraseActions` + quiet footer bar on the right.
   - Mobile: compact top row (`PageHeader` + `StreakBadge`), centered hero `PhraseCard`, post-flip `PhraseActions`, and clean bottom footer (`border-t border-border pt-4`) with tomorrow note + ghost `"Oefen nu"` button.
   - Loading `Skeleton` uses `rounded-card aspect-4/5 max-w-md` (no `rounded-arch`).
2. **Browse (`/alle`) & Detail (`/alle/:id`) — `src/features/browse/`**:
   - Crisp filter bar: search `TextField`, wrapped `ToggleChip` type/status filters, and tabular result counter (`t-ui-sm text-text-muted tabular-nums`).
   - Phrase list: clean unified card list (`rounded-lg bg-surface border border-border divide-y divide-border shadow-elev-sm`) where each row (`min-h-14 px-4 py-3.5 hover:bg-surface-sub/60 transition-colors`) shows the phrase in `t-reading text-text` alongside a compact `TypeBadge` and quiet status icons (`Check` in `text-success`, filled `Heart` in `text-warm`).
   - Detail view: clean back button, centered `PhraseCard` (`size="compact"`), `PhraseActions`, and prev/next navigation row.
3. **Practice (`/oefenen`, `/oefenen/sessie`) — `src/features/practice/`**:
   - `TypeTile`: crisp selectable cards (`rounded-lg border p-4 bg-surface transition-colors`; selected: `border-accent bg-accent-soft/60`, accent check indicator; unselected: `border-border hover:border-border-strong`).
   - Session view: clean `ProgressBar` + tabular counter (`3 / 10`), centered `PhraseCard`, clean action buttons below.
   - `PracticeSummary`: elevated `Surface` card with crisp tabular stats, clean divider (`border-t border-border`), and sleek reviewable phrase rows without `Ornament` or `relief-*`.
4. **Shared `PhraseActions` (`src/features/phrase/PhraseActions.tsx`)**:
   - Side-by-side `44 px+` toggle buttons (`rounded-md border px-4 py-2.5 t-ui font-medium press`):
     - Known active: `bg-accent-soft border-accent text-accent` + `Check`.
     - Favourite active: `bg-surface-sub border-warm/50 text-warm` + filled `Heart`.
     - Inactive: `bg-surface border-border text-text hover:bg-surface-sub hover:border-border-strong`.
5. **Settings (`/instellingen`) — `src/features/settings/SettingsPage.tsx`**:
   - Stacked `Surface variant="elevated"` cards (`rounded-card p-6`) for Weergave (`SegmentedControl` for Systeem / Licht / Donker), Voortgang (clean metric tiles with `tabular-nums`), and Gegevens / Reset (`Button` + destructive `Dialog`). No `Ornament` dividers.

### R03b.11 Dev-only Design Workshop — `/design` (`src/features/design/`)

- Remains registered **only when `import.meta.env.DEV`** and strictly absent from production `dist` (verified in build check).
- Update title to **"Ontwerpsysteem"** (eyebrow **"Helder"**) and update the unique dev-only marker string check accordingly.
- Showcases:
  - All `--c-*` colour swatches (light + dark hex values and live computed WCAG contrast ratio against paired backgrounds).
  - `Newsreader` + `Inter` typography specimens for every `t-*` role, including a long Dutch compound word and a 70-character phrase.
  - Radius (`sm` / `md` / `lg` / `card` / `pill`) and elevation (`elev-sm` / `elev-md` / `elev-lg`) specimens.
  - Every UI component in every state (`default`, `hover`, `selected`, `disabled`, `loading`, `error`).
  - `FlipCard` / `PhraseCard` in `hero` and `compact` sizes with short, medium, and long phrases.
  - Motion toggle / preview and theme switcher (`Systeem` / `Licht` / `Donker`).

### R03b.12 Legacy Scultura cleanup

After refactoring, run a repository-wide grep across `src/` and `index.html` to verify **zero** remaining references to legacy Scultura identifiers or classes:
`marble`, `lapis`, `sanguine`, `verdigris`, `c-gold`, `c-paper`, `c-vein`, `c-edge`, `relief-`, `recess`, `hatch`, `incised`, `rounded-arch`, `rounded-stone`, `Keystone`, `Ornament`, `Bottega`, `Cormorant`, `Cinzel`.

---

## 6. Tests required

1. **`src/styles/tokens.contrast.test.ts`** — imports `tokens.css?raw`, parses every `--c-*` `light-dark(#hex, #hex)` token, and asserts WCAG contrast ratios in **both** light and dark modes:
   - `c-text` on `c-bg`, `c-surface`, `c-surface-sub` ≥ **7:1**
   - `c-text-muted` on `c-bg`, `c-surface`, `c-surface-sub` ≥ **4.5:1**
   - `c-border-strong` on `c-bg`, `c-surface`, `c-surface-sub` ≥ **3:1**
   - `c-accent` on `c-bg`, `c-surface`, `c-surface-sub`, `c-accent-soft`, `c-card-back` ≥ **4.5:1**
   - `c-on-accent` on `c-accent`, `c-accent-hover`, `c-accent-pressed` ≥ **4.5:1**
   - `c-warm`, `c-success`, `c-danger` on `c-bg`, `c-surface`, `c-surface-sub` ≥ **4.5:1**
   - `c-warm` on `c-card-back` ≥ **4.5:1**
   - `c-card-back-text` on `c-card-back` ≥ **7:1** · `c-card-back-muted` on `c-card-back` ≥ **4.5:1**
2. **Component unit & accessibility tests** — update and pass tests for `FlipCard`, `PhraseCard`, `phraseSize`, `Button`, `ToggleChip`, `SegmentedControl`, `TextField`, `Dialog`, `StreakBadge`, `ThemeProvider` (asserting updated `#f8f9fb` / `#0b0d11` meta theme-colors), `AppShell`, and all R04 screens (`Today`, `Browse`, `PhraseDetail`, `Practice`, `Settings`) with **zero `axe` violations**.
3. **Playwright E2E tests (`e2e/`)** — all existing shell, journey, and `@axe-core/playwright` scans pass across mobile and desktop viewports in **both light and dark modes**, with zero horizontal scroll at `320px` width.
4. **Production bundle check** — `pnpm build` succeeds; `/design` workshop code and marker string are absent from `dist`; only Latin `.woff2` subsets for `Newsreader` and `Inter` exist in `dist/assets/`.

---

## 7. Acceptance criteria (run and report; the human verifies the visual items)

1. `pnpm check` and `pnpm e2e` pass completely with zero warnings or errors.
2. `pnpm build` succeeds; `/design` is absent from `dist`; legacy Scultura grep (§R03b.12) returns zero matches in `src/` and `index.html`.
3. **Fonts:** zero network requests to external font hosts; only Latin subsets of `Newsreader Variable` and `Inter Variable` load (report font package names and bundled `.woff2` sizes).
4. **Contrast test:** `tokens.contrast.test.ts` passes for all light and dark token pairs; list any token adjustments made.
5. **Human (`pnpm dev` → `/design` and all screens):** visual aesthetic reads as clean, minimalistic, modern, and professional — flat untextured surfaces, crisp 1 px hairlines, sharp editorial `Newsreader` phrases against crisp `Inter` UI chrome, restrained Architectural Cobalt accent.
6. **Human (Light & Dark modes):** toggle `Systeem` / `Licht` / `Donker` — zero flash on reload; light mode feels bright and editorial; dark mode feels sleek and high-craft (deep slate-obsidian with subtle top-edge rim highlights, not inverted grey).
7. **Human (Responsive & Zoom):** resize `320px` → `1440px` — bottom `TabBar` switches cleanly to desktop `SideRail` at `1024px`; no horizontal scrolling; card text never clips at 200% browser zoom.
8. **Human (Accessibility):** keyboard-only Tab reaches skip link, nav, flip card, and actions; Space/Enter flips smoothly; focus rings (`--c-accent`) are crisp in both themes; DevTools `prefers-reduced-motion` switches flip to cross-fade; `forced-colors` keeps clear borders on all cards and controls.
9. **Human (Real phone, `pnpm dev --host`):** notch/home-bar safe areas respected, ≥ 44 px touch targets feel comfortable, Dutch diacritics render cleanly, and the 3D card flip animates smoothly at 60 fps.

---

## 8. Final report

Report installed/removed font packages and bundled `.woff2` file sizes; contrast test results (and any token tweaks); confirmation that legacy Scultura tokens/components were fully removed; command outputs for `pnpm check`, `pnpm build`, and `pnpm e2e`; and any deviation from this document with rationale.
