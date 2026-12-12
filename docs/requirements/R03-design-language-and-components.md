# R03 — Design language "Scultura", design system and app shell

> **Before starting:** read `AGENTS.md` completely and follow its agent protocol (plan → wait for "go" → implement → verify → commit → stop).
> This document covers **only** R03. R01 and R02 must be complete (`pnpm check` green).
> **Where aesthetics and accessibility conflict, accessibility (WCAG 2.2 AA) wins.**

## 1. Goal

Create the complete visual and interaction foundation: design tokens, typography, light/dark theming, reusable components, the hero **flip card**,
the responsive app shell (mobile bottom navigation, desktop side rail) and a dev-only design workshop page. After R03 the human can open the app
and *see and feel* the design. Screens with real behaviour come in R04.

## 2. Preconditions

- `pnpm check` is green. `src/domain` and `src/content` from R02 exist (the `Phrase` type is used by `PhraseCard`).

## 3. Out of scope

Persistence, real screen content, auth, PWA. Page components are placeholders showing only the `PageHeader`.

---

## 4. Design philosophy — "If Michelangelo built an app"

Michelangelo said the figure already lives inside the block and the sculptor's job is to free it. He called sculpture *per forza di levare*
("by taking away"). Our app does exactly that with a phrase: the front of the card is **stone with the phrase incised into it**; the back is the
**idea set free, as a drawing on paper**. The flip is the moment the figure is revealed.

Seven principles. Every screen and component must be defensible against them. Reviewers will use this list.

1. **Per forza di levare — subtract.** One focal point per screen. At most one primary action visible at a time. No element without a function.
   When in doubt, remove.
2. **Chiaroscuro — one light.** A single light source from the **top-left** governs every highlight and shadow in the app. Hierarchy comes from
   light and depth, not from borders and colour. Shadows always fall to the bottom-right; they are warm umber, never pure black.
3. **Terribilità and grazia — gravity and grace.** Dramatic scale contrast: very large, calm display lettering against small, precise inscription labels.
   Generous silence (negative space) around the focal point, like the gap between the fingers in the *Creation of Adam*.
4. **Contrapposto — weighted balance.** Prefer asymmetry that balances (golden-section layouts) over dead-centre symmetry on desktop.
5. **Non-finito — honest material.** Leave the hand visible: fine chisel-hatching, grain and veining show the material. Never glossy, never glassy.
6. **Disegno — structure before ornament.** Proportion comes first: golden ratio (≈ 1.618) and Fibonacci spacing. Ornament is rare, small and functional.
7. **Material truth.** Surfaces behave like their material. Marble is cool, heavy and still. Paper is warm and light. Buttons are pressed *into* stone (they depress); they do not "pop".

**Palette story:** Carrara marble (grounds), pietra-serena grey-blue (edges), lapis-lazuli ultramarine (the pigment Michelangelo reserved for the most important places: primary action and focus),
red chalk *sanguine* (emphasis, heart, streak), iron-gall ink (text on paper), gold leaf (decoration only). Dark mode is **"Notte"**: basalt and warm moonlit marble.

**Never do:** glassmorphism, gradients as brand colour, purple/blue-purple "tech" gradients, pure `#000`/`#fff` surfaces, emojis, stock illustrations, pill-shaped buttons,
bouncy springs, drop shadows in black, text on gold, relying on shadow alone to signal interactivity, low-contrast "neumorphism".

---

## 5. Requirements

### R03.1 Dependencies (install with pnpm)

Runtime: `clsx`, `lucide-react`, Fontsource packages for three families (self-hosted, no CDN):
**Cormorant Garamond** (variable if available), **Cinzel** (variable if available), **Inter** (variable).
For each, verify the package exists and which subset/weights are available; prefer the `@fontsource-variable/*` packages; fall back to static `@fontsource/*` with only the weights listed in §5.3.
Dev: `vitest-axe` (verify the package exists; otherwise use `axe-core` directly with a small helper).

Import **only the Latin subsets** (Dutch needs Latin; verify `ë ï é è ü ö` render) and only needed weights/axes. No remote font requests anywhere.

### R03.2 Design tokens — `src/styles/tokens.css`

Single source of truth. Colours use `light-dark()` so each token holds its light and dark value on one line.
Theme control:

```css
:root { color-scheme: light dark; }
:root[data-theme='light'] { color-scheme: light; }
:root[data-theme='dark']  { color-scheme: dark; }
```

(`light-dark()` is baseline in current browsers; confirm support on MDN before relying on it and report the result.)

#### Colour tokens (copy exactly; format `light-dark(<light>, <dark>)`)

| Token | Light | Dark ("Notte") | Role |
|---|---|---|---|
| `--c-marble` | `#f3efe8` | `#12100d` | page ground |
| `--c-marble-raised` | `#fbf9f5` | `#1c1915` | lit, raised surfaces |
| `--c-marble-sunken` | `#e8e2d7` | `#0a0907` | carved recesses (inputs, wells) |
| `--c-vein` | `#cfc8bb` | `#34302a` | decorative hairlines only |
| `--c-edge` | `#7d766a` | `#7a7264` | functional outlines & icons at rest (≥ 3:1) |
| `--c-ink` | `#1b1814` | `#f0e9dc` | text |
| `--c-ink-muted` | `#5e574d` | `#a99f90` | secondary text |
| `--c-lapis` | `#20388f` | `#8ea6ff` | primary action, links, focus |
| `--c-lapis-hover` | `#2b47a8` | `#a6b9ff` | primary hover |
| `--c-lapis-pressed` | `#182b6e` | `#7a93f0` | primary pressed |
| `--c-on-lapis` | `#ffffff` | `#0e1230` | text on lapis |
| `--c-sanguine` | `#8f3626` | `#e88468` | emphasis, heart, streak |
| `--c-gold` | `#b08a3e` | `#d4af5a` | gilding — **decorative only; never text, never the sole indicator** |
| `--c-verdigris` | `#2f6b55` | `#6ccb9b` | success |
| `--c-danger` | `#b3261e` | `#ff8a80` | errors / destructive |
| `--c-paper` | `#eadbc0` | `#2b2119` | drawing paper (card back) |
| `--c-paper-ink` | `#2a1c12` | `#f2e6cf` | iron-gall ink on paper |
| `--c-paper-ink-muted` | `#5a4636` | `#bba98f` | secondary text on paper |
| `--shadow-ink` | `rgb(38 28 18)` | `rgb(0 0 0)` | shadow base colour (use via `color-mix`) |
| `--highlight-ink` | `rgb(255 255 255)` | `rgb(255 236 210)` | highlight base colour (use via `color-mix`) |

The luminance values were estimated by hand. **R03.12 includes an automated contrast test; if any pair fails, adjust the lightness of that token minimally, keep its hue, and report the change.**

#### Light physics (shadows, elevation)

Define as variables and map to utilities. One source of light: top-left → positive x/y offsets. Build with `color-mix(in srgb, var(--shadow-ink) N%, transparent)`.

- `--shadow-relief-sm` (chips, rows): inset 1px 1px highlight 70%; inset −1px −1px shadow 8%; `1px 2px 2px` shadow 10%; `3px 6px 10px −3px` shadow 16%.
- `--shadow-relief-md` (buttons, tab bar, cards in lists): inset highlight 75%; inset shadow 10%; `2px 3px 4px` 12%; `8px 14px 24px −6px` 22%.
- `--shadow-relief-lg` (hero card): inset highlight 80%; inset shadow 12%; `3px 5px 8px` 14%; `18px 28px 44px −12px` 30%.
- `--shadow-recess` (inputs, wells, pressed controls): `inset 2px 3px 5px` shadow 22%; `inset −1px −1px 0` highlight 60%.
- In dark mode the highlight inset is a faint warm edge (≈ 10–14% of `--highlight-ink`) and shadows are deeper; tune by eye on a real phone in a dark room.

#### Typography tokens

```css
--font-display: 'Cormorant Garamond Variable', 'Cormorant Garamond', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif;
--font-inscription: 'Cinzel Variable', 'Cinzel', 'Palatino Linotype', Georgia, serif;   /* caps-only face */
--font-ui: 'Inter Variable', 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif;
```

(Use the exact family names the installed Fontsource packages register; verify.)
`font-display: swap` for all faces. Keep fallback stacks metric-close to avoid layout shift (target CLS < 0.1).

Semantic text roles (implement as Tailwind `@utility` classes in `src/styles/base.css`):

| Role | Family / weight | Size | Notes |
|---|---|---|---|
| `t-display` (phrase on card) | display 500 | `clamp(1.875rem, 9cqi, 3.25rem)`; steps per §5.9 | lh 1.08, tracking −0.01em, `text-wrap: balance`, `hyphens: auto`, `overflow-wrap: break-word` |
| `t-title` (page H1) | display 600 | `clamp(2rem, 7vw, 3rem)` | lh 1.05 |
| `t-heading` (section H2/H3) | display 600 | 1.5rem | lh 1.15 |
| `t-reading` (meaning, examples, list phrases) | display 500 | 1.375rem | lh 1.45; **never below 1.25rem** |
| `t-inscription` (eyebrows, type labels) | inscription 500 | 0.75rem | uppercase, tracking 0.16em, ink-muted. Real uppercase via `text-transform` (never small-caps) |
| `t-ui` (controls, forms, helper text) | ui 400/500 | 0.9375rem | lh 1.5; form inputs **16 px minimum** (prevents iOS zoom) |
| `t-ui-sm` (tab labels, meta) | ui 500 | 0.75rem | never smaller |

If the human reports Cormorant Garamond as too light at `t-reading`, raise weight to 600 before raising size.

#### Space, shape, motion, layers

- **Fibonacci spacing** (px → rem): `--spacing-f1` 5 → 0.3125rem, `f2` 8 → 0.5rem, `f3` 13 → 0.8125rem, `f4` 21 → 1.3125rem, `f5` 34 → 2.125rem, `f6` 55 → 3.4375rem, `f7` 89 → 5.5625rem.
  Tailwind's default numeric spacing remains available for micro-adjustments. Interactive controls ≥ 44 × 44 px override the scale where needed.
- **Golden proportions:** hero card aspect `5 / 8` (minimum, may grow); desktop two-column split `1.618fr 1fr`.
- `--radius-chip: 2px`, `--radius-stone: 6px`. The *arch* shape (hero card) uses `border-radius: 999px 999px var(--radius-stone) var(--radius-stone)`.
- Motion: `--ease-stone: cubic-bezier(0.22, 0.8, 0.2, 1)`; `--dur-press: 120ms`; `--dur-fade: 200ms`; `--dur-rise: 520ms`; `--dur-flip: 760ms`.
- Layers: `--z-card: 10`, `--z-sticky: 20`, `--z-nav: 30`, `--z-dialog: 40`, `--z-toast: 50`.
- Layout: `--gutter: clamp(1.3125rem, 5vw, 2.125rem)`; `--nav-h: 4.25rem`; `--rail-w: 15rem`.

#### Tailwind mapping

Map semantic tokens into Tailwind with `@theme inline` so utilities resolve at use-time and follow the theme:
`bg-marble`, `bg-marble-raised`, `bg-marble-sunken`, `text-ink`, `text-ink-muted`, `bg-lapis`, `text-on-lapis`, `text-sanguine`, `border-edge`, `border-vein`, `bg-paper`, `text-paper-ink`, …,
`font-display`, `font-inscription`, `font-ui`, `shadow-relief-sm|md|lg`, `shadow-recess`, `p-f3`, `gap-f4`, `rounded-stone`, `ease-stone`.
Components may reference motion tokens via Tailwind's CSS-variable shorthand (e.g. `duration-(--dur-flip)`). **No hex values, no pixel values and no arbitrary colours in component code.**
Verify the exact `@theme` / `@theme inline` syntax in the installed Tailwind documentation before writing it.

### R03.3 Global styles — `src/styles/base.css` (imported after Tailwind and tokens)

1. **Ground:** `body` uses `--c-marble`, `--font-ui`, `--c-ink`. A fixed full-viewport pseudo-element (`body::before`, `position: fixed; inset: 0; z-index: -1; pointer-events: none`) carries the marble:
   a very subtle SVG-noise grain (inline `data:` SVG with `feTurbulence`, < 2 KB, alpha ≈ 5%), two or three faint diagonal vein gradients, and a soft top-left light vignette.
   It must be *felt, not seen*: texture must never reduce text contrast below AA. (No `background-attachment: fixed` — janky on iOS.)
2. **Focus:** `:focus-visible { outline: 2px solid var(--c-lapis); outline-offset: 3px; }` for every interactive element. Never remove outlines without replacement.
3. **Selection:** `::selection` uses sanguine at ~24% over transparent.
4. **Scrollbars:** `scrollbar-width: thin; scrollbar-color: var(--c-edge) transparent`.
5. **Dutch typography:** `html { lang="nl" }` in markup; `hyphens: auto` for display/reading roles; long compounds must never overflow (`overflow-wrap: break-word`).
6. **Reduced motion:** under `prefers-reduced-motion: reduce` all durations collapse to ≈ 1 ms except opacity fades ≤ 150 ms; no transforms, no parallax, no sheen.
7. **Forced colours:** under `forced-colors: active`, relief elements keep a visible `1px solid CanvasText` border (give relief components `border: 1px solid transparent` by default so it appears); icons use `currentColor`; focus outlines use `Highlight`.
8. **More contrast:** under `prefers-contrast: more`, `--c-vein` → `--c-edge`, relief shadows are reduced and borders are drawn at full `--c-edge`.
9. **Performance:** animate only `transform` and `opacity`. Card gets `contain: layout paint`. Long lists use `content-visibility: auto` with `contain-intrinsic-size`.
10. **Utilities:** `t-*` text roles (§5.2), `relief-sm|md|lg` and `recess` surface utilities (shadow + highlight edge), `hatch` (non-finito chisel marks:
    `repeating-linear-gradient(-45deg, <ink-muted at ~35%> 0 1px, transparent 1px 5px)`), `press` (on `:active`: `translateY(1px)` and swap relief → recess within `--dur-press`).

### R03.4 Theme system — `src/features/theme/`

- `ThemeProvider` + `useTheme()` → `{ preference: 'system' | 'light' | 'dark'; resolved: 'light' | 'dark'; setPreference }`.
- Applies `data-theme` on `<html>` only for explicit light/dark (removes it for `system`). Listens to `matchMedia('(prefers-color-scheme: dark)')` changes for `system`.
- **No flash:** `index.html` contains a tiny inline script (try/catch) that reads `localStorage['spreuken:theme']` and sets `data-theme` before first paint.
  (R07 will add a CSP hash for it — note that in a comment.)
- Maintains one `<meta name="theme-color">`: light `#f3efe8`, dark `#12100d`; updated on resolve changes.
- Persistence in R03: localStorage only, behind a small safe-storage helper (`src/lib/safeStorage.ts`, try/catch, returns `null` on failure). R04 additionally stores it in `Progress.settings.theme`.

### R03.5 Internationalisation of strings — `src/i18n/nl.ts`

A single typed `as const` object, grouped by area. R03 creates and uses the groups below; R04 extends it. Dutch text exactly as given.

```ts
export const nl = {
  app: { name: 'Spreuken', tagline: 'Elke dag een nieuwe spreuk' },
  nav: {
    label: 'Hoofdnavigatie', today: 'Vandaag', all: 'Alle', practice: 'Oefenen', settings: 'Instellingen',
    skipToContent: 'Ga naar de inhoud',
  },
  phraseType: {
    proverb: { singular: 'Spreekwoord', plural: 'Spreekwoorden' },
    saying: { singular: 'Gezegde', plural: 'Gezegden' },
    idiom: { singular: 'Uitdrukking', plural: 'Uitdrukkingen' },
  },
  card: {
    flipLabel: 'Draai de kaart om',
    hintTouch: 'Tik om de betekenis te onthullen',
    hintPointer: 'Klik om de betekenis te onthullen',
    meaning: 'Betekenis',
    example: 'Voorbeeld',
    announceFront: 'Spreuk getoond',
    announceBack: 'Betekenis getoond',
  },
  theme: { heading: 'Weergave', system: 'Systeem', light: 'Licht', dark: 'Donker' },
  common: { loading: 'Even laden…', retry: 'Opnieuw proberen', close: 'Sluiten', cancel: 'Annuleren', confirm: 'Bevestigen' },
} as const;
```

### R03.6 Icons

`lucide-react` only, imported per icon (tree-shaken), `strokeWidth={1.5}`, size 20/24, `aria-hidden` unless the icon is the only content of a control (then the control has an accessible name).
Nav icons: Vandaag `Sun`, Alle `Landmark` (a colonnade = the library), Oefenen `Hammer` (the sculptor's mallet), Instellingen `SlidersHorizontal`. Others: `Heart`, `Check`, `X`, `Search`, `ChevronLeft`, `ChevronRight`, `Monitor`, `Moon`.
Verify each icon name exists in the installed version. Custom inline SVG (hand-drawn, same 1.5 stroke): **Wordmark/monogram**, **Ornament**, **Tally marks** (R04).

### R03.7 Components — `src/components/ui/` (all typed, accessible, documented by the design page)

Common: forward native attributes (`React 19`: `ref` is a prop), use `clsx`, tokens only, min target 44 × 44 px, visible focus, pressed = recess.

1. **`Button`** — variants `primary` (lapis fill, `text-on-lapis`, relief-md; hover `lapis-hover`; pressed `lapis-pressed` + recess), `secondary` (marble-raised, relief-md, ink text, `edge` border), `ghost` (text only, underline on hover). Sizes `md` (min-h 44) and `lg` (min-h 56). Labels set in `t-ui` weight 600; the primary variant may use the inscription face uppercase with tracking for short labels (decide on the design page, keep one convention). Props: `loading` (spinner + `aria-busy`, disabled), `iconStart/iconEnd`, `fullWidth`. Disabled: reduced opacity **and** a distinct hatch pattern; never rely on colour alone.
2. **`IconButton`** — square 44 px, requires `label` prop (→ `aria-label`), variants `ghost|secondary`.
3. **`ToggleChip`** — `aria-pressed` button; unselected = relief-sm; selected = recess + lapis text + check icon (colour is never the only signal). Used for type filters.
4. **`SegmentedControl`** — `role="radiogroup"` with roving tabindex, ←/→ (and ↑/↓) move + select, Home/End; selected segment is recessed with a lapis label. Used for theme and count.
5. **`TextField`** — visible `<label>` above (never placeholder-as-label), recessed well, 16 px text, `edge` outline (≥ 3:1), `aria-describedby` for hint and error, error text in `danger` with an icon and `role="alert"`; supports `type="search"` with a clear button (`IconButton`), `enterKeyHint`, `autoComplete`.
6. **`Dialog`** — native `<dialog>` + `showModal()` (focus trap, Esc, inert background for free). Controlled `open` prop; restores focus to the opener; backdrop = ink at ~45%; panel = raised marble with relief-lg and a hatch top edge; closes on backdrop click only for non-destructive dialogs; `aria-labelledby`. Entry: rise + fade (`--dur-rise`).
7. **`StatusMessage` / `Toast`** — `role="status"` (`aria-live="polite"`) for info/success, `role="alert"` for errors; auto-dismiss ≥ 6 s but pause on hover/focus; dismissible; position above the tab bar respecting safe-area.
8. **`Skeleton`** — marble block with a slow light *sheen* sweep (transform-based); static under reduced motion.
9. **`ProgressBar`** — recessed trough; fill uses `hatch` over lapis (the block being carved); exposes `role="progressbar"` with `aria-valuenow/min/max` and text alternative.
10. **`Keystone`** — small raised tablet with a type label in `t-inscription` (the arch's keystone). Variants by type are distinguished by **label text**, not colour.
11. **`Ornament`** — hairline in `--c-vein` with a tiny central gold diamond; `aria-hidden`; used under page titles and inside the card back.
12. **`Surface`** — `raised | sunken | paper` containers with the correct relief and 1px transparent border (for forced-colours).
13. **`Wordmark`** — "Spreuken" in the inscription face with a monogram "S" set inside a small arch niche; sizes `sm|md`; SVG/text only.
14. **`EmptyState`** — hatch-border panel, title in `t-heading`, text, optional action `Button`.
15. **`VisuallyHidden`** — standard clip pattern.

### R03.8 `FlipCard` and `PhraseCard` — `src/components/FlipCard/`

**`FlipCard` (generic, controlled)**

```ts
interface FlipCardProps {
  flipped: boolean;
  onFlippedChange: (next: boolean) => void;
  front: ReactNode;
  back: ReactNode;
  label: string;          // accessible name of the flip button
  announceFront: string;  // text announced when the front becomes visible
  announceBack: string;   // text announced when the back becomes visible (the caller should include the meaning)
  shape?: 'arch' | 'block'; // default 'block'
  className?: string;
}
```

Structure and behaviour (all required):

- **3D:** wrapper with `perspective` (≈ 1400px); inner element `transform-style: preserve-3d` rotates 0 → 180° on Y over `--dur-flip` with `--ease-stone`;
  both faces occupy the **same grid cell** (`grid-area: 1 / 1`) so the card height is the taller face (no clipping at large text sizes or 200% zoom);
  faces use `backface-visibility: hidden` including the `-webkit-` prefix; the back face is pre-rotated 180°.
  **Safari rules:** do not put `overflow`, `filter`, `opacity < 1`, `mix-blend-mode`, `clip-path` or `mask` on the `preserve-3d` element or its direct wrapper (they flatten the 3D context);
  round corners on the faces themselves.
- **Lift & light:** the cast shadow is a **separate non-rotating layer** behind the card (the light never rotates): during the flip it scales slightly and softens (card "lifts" ≈ 34px in z, shadow spreads), then settles.
  A soft sheen (diagonal highlight) sweeps across the marble once during the flip.
- **Pointer light (desktop only):** `(hover: hover) and (pointer: fine)` and no reduced motion → a radial highlight on the front follows the pointer using CSS variables updated in a `requestAnimationFrame`-throttled `pointermove`.
- **Interaction:** a single full-card `<button>` (absolutely positioned overlay) toggles the card. Click/tap, **Enter** and **Space** work. Static accessible name = `label`; state via `aria-pressed={flipped}`.
  The visible face's content is real DOM text (selectable semantics preserved); the hidden face has `inert` and `aria-hidden`.
  Interactive controls (favourite, known…) are **never** inside the card; callers render them below it.
- **Announcements:** a visually hidden `aria-live="polite"` region updates with `announceFront`/`announceBack` **only after a user-initiated flip** (not on initial render).
- **Reduced motion:** no rotation; faces cross-fade in ≤ 150 ms; no sheen, no lift.
- **Shapes:** `arch` = semicircular top (`border-radius: 999px 999px var(--radius-stone) var(--radius-stone)`) used on the Today hero card; `block` = `--radius-stone` all round for lists/detail.
  Content must never clip inside the arch for container widths 280–448 px and 200% text zoom — verify and report.
- Sizing: container-type `inline-size`; width `min(100%, 28rem)`; min aspect `5 / 8` on mobile (`block`: `4 / 5`).

**`PhraseCard` (domain-aware)**

```ts
interface PhraseCardProps { phrase: Phrase; flipped: boolean; onFlippedChange: (n: boolean) => void; shape?: 'arch' | 'block'; showHint?: boolean }
```

- **Front = sculpture.** Face: marble-raised + grain + veins + top-left light gradient, 1px edge at ~40%, relief-lg (on the separate shadow layer).
  Top: `Keystone` with the type label (centred on the arch apex, overlapping the border). Centre: the phrase in `t-display`, **incised** (light from top-left → highlight on the bottom-right inner edge,
  shadow on the top-left inner edge: `text-shadow: 1px 1px 0 <highlight 70%>, -1px -1px 0 <shadow 18%>`; ink stays at full contrast).
  Bottom: hint line (`t-ui-sm`, ink-muted) — "Tik…" on touch, "Klik…" on fine pointer (small hook `usePointerKind()` using `matchMedia('(pointer: coarse)')`), hidden when `showHint` is false. Bottom edge: a band of `hatch` (non-finito: the block is not fully polished).
- **Back = disegno.** Face: `--c-paper` with a faint ruled drawing frame, small corner crop marks, and a few sanguine hatch strokes in the top-left corner (a study mark). Eyebrow "Betekenis" (`t-inscription`, sanguine),
  meaning in `t-reading` (`paper-ink`), `Ornament`, eyebrow "Voorbeeld", example in italic `t-reading` (`paper-ink-muted`). If content is taller than the face, the face grows (no inner scroll).
- **Phrase size steps** (pure util `getPhraseSizeClass(text): 'lg' | 'md' | 'sm'` in `phraseSize.ts`): ≤ 26 chars → lg, ≤ 52 → md, otherwise sm, mapping to progressively smaller `clamp()` values of `t-display`. Unit-tested.
- Entry choreography (Today): card rises 13 px → 0 with opacity 0 → 1 and shadow expanding over `--dur-rise`; then the letters "settle" (letter-spacing 0.06em → 0, opacity) over ≈ 700 ms. Skipped under reduced motion.

### R03.9 App shell — `src/components/layout/`

- **`AppShell`**: skip link ("Ga naar de inhoud") as the first focusable element; `<main id="main" tabIndex={-1}>` landmark; content container `max-w` ≈ 72rem, padding `--gutter`.
  `min-h-dvh`; honour `env(safe-area-inset-*)` on all sides; bottom padding = nav height + safe area + `f4`.
- **Mobile / tablet (< `lg`) — `TabBar`:** fixed bottom "plinth": raised marble slab (relief-md) with a 1px top `--c-vein` line; four destinations; each item min 64 × 56, icon 24 + label `t-ui-sm`.
  Active item: label and icon in lapis, icon sits in a small **arch-shaped recess** (the niche motif); `aria-current="page"`. `<nav aria-label={nl.nav.label}>`.
- **Desktop (≥ `lg`) — `SideRail`:** fixed left rail (`--rail-w`): `Wordmark` at top, vertical nav with larger items (same active niche), quiet footer area (theme quick-toggle comes in R04). Rail separated by a vertical vein line, no heavy shadow.
- **Router skeleton — `src/app/router.tsx`** (React Router data API, lazy-loaded route modules, default exports only for those): `/` Vandaag, `/alle`, `/oefenen`, `/instellingen`, `*` NotFound; dev-only `/design`.
  Each placeholder page renders `PageHeader` (eyebrow in `t-inscription`, H1 in `t-title`, `Ornament`) and nothing else. `App.tsx` mounts `ThemeProvider` and `RouterProvider` (R01's placeholder is replaced; update its test).
- **`NotFoundPage`** with `EmptyState`: "Deze pagina bestaat niet" and a button "Terug naar vandaag" (add the strings to `nl.ts`).
- Document title per route ("Vandaag · Spreuken").

### R03.10 Design workshop — `/design` (dev only)

Name it **"Bottega"** (Michelangelo's workshop) in its title. Registered **only when `import.meta.env.DEV`**; it must not exist in the production bundle (verify by building and searching `dist` for a unique marker string; report).
Sections: colour swatches (token name, light and dark values, **computed contrast ratio against its paired background**), typography specimens for every role (including a long Dutch compound word and a 70-character phrase),
spacing scale, elevation (relief-sm/md/lg/recess), every component in every state (default, disabled, loading, error, selected), `FlipCard` in `arch` and `block` shapes with short/medium/long phrases, a motion test button, and a theme switcher.

---

## 6. Tests required

1. `tokens.contrast.test.ts` — imports `tokens.css?raw`, parses every `light-dark(a, b)` token whose values are hex colours (shadow/highlight inks given as `rgb(...)` are skipped) and asserts WCAG contrast ratios for **both** themes:
   - `ink` on `marble`, `marble-raised`, `marble-sunken` ≥ 7:1 · `ink-muted` on the same three ≥ 4.5:1 · `edge` on the same three ≥ 3:1
   - `lapis` on the three grounds ≥ 4.5:1 · `on-lapis` on `lapis` ≥ 4.5:1 and on `lapis-hover` ≥ 4.5:1 · `on-lapis` on `lapis-pressed` ≥ 4.5:1
   - `sanguine`, `verdigris`, `danger` on `marble`, `marble-raised`, `marble-sunken` ≥ 4.5:1 · `sanguine` on `paper` ≥ 4.5:1
   - `paper-ink` on `paper` ≥ 7:1 · `paper-ink-muted` on `paper` ≥ 4.5:1
2. `phraseSize.test.ts` — boundaries (26/27, 52/53), empty string.
3. `FlipCard.test.tsx` — click, Enter, Space toggle; `aria-pressed`; hidden face is `inert` and `aria-hidden`; live region empty on mount and updated after a user flip; controlled behaviour; no controls inside the card are reachable when hidden; axe has no violations.
4. `PhraseCard.test.tsx` — front shows type label and phrase; back shows meaning and example; type labels come from `nl`.
5. `SegmentedControl`, `ToggleChip`, `TextField`, `Button`, `Dialog` — behaviour + axe (polyfill `HTMLDialogElement.showModal/close` in the test setup if jsdom lacks them).
6. `ThemeProvider.test.tsx` — attribute applied/removed, persistence, system changes, meta theme-color.
7. `TabBar`/`AppShell` — landmarks, `aria-current`, skip link is first tabbable, all four links present.
8. `e2e/shell.spec.ts` — in mobile and desktop projects: nav works, correct nav variant per viewport (bottom bar vs rail), skip link works, theme switch persists after reload (using `/design` is **not** allowed in e2e since it is dev-only; use the production build and the future settings page placeholder or set `localStorage` directly), no horizontal scroll at 320 px width.

## 7. Acceptance criteria (run and report; the human verifies the visual items)

1. `pnpm check` and `pnpm e2e` pass. `pnpm build` succeeds and `/design` is **absent** from `dist`.
2. **Human:** `pnpm dev` → open `/design`. Verify: marble ground reads as stone, not as a pattern; incised phrase looks carved; the card flip rotates with lift, the shadow stays bottom-right, and a soft sheen passes; back reads as drawing paper.
3. **Human:** toggle light/dark/system — no flash on reload; dark mode feels like basalt and moonlit marble, not "inverted".
4. **Human:** resize from 320 px to 1440 px — bottom plinth becomes side rail at 1024 px; no horizontal scrolling; the arch card never clips its text; at browser zoom 200% everything still reads.
5. **Human:** keyboard only — Tab reaches skip link, nav, flip button; Space/Enter flips; focus rings are clearly visible in both themes.
6. **Human:** DevTools → Rendering → emulate *prefers-reduced-motion* → flip becomes a cross-fade; emulate *forced-colors* → all controls still have visible boundaries.
7. **Human (real phone, `pnpm dev --host`, same Wi-Fi):** notch/home-bar safe areas respected; tap targets comfortable; fonts load (Dutch diacritics correct); the flip animates at a smooth frame rate.
8. Fonts: no network requests to external font hosts; only Latin subsets and used weights load (report the font file sizes).
9. Contrast test passes; list any tokens you had to adjust.

## 8. Final report

Installed font package names and sizes; contrast adjustments; any deviation from this document with reasons; screenshots are not required but describe what you verified in the browser.
