# R05 — Simple External Authentication & Accounts (Firebase Auth)

> **Before starting:** read `AGENTS.md` completely and follow its agent protocol (plan → wait for "go" → implement → verify → commit → stop).
> This document covers **only** R05. R01–R04b must be complete (`pnpm check` and `pnpm e2e` green).
> Visual language is defined in R03b ("Helder") — reuse its semantic tokens, typography roles, elevation, and UI primitives (`Surface`, `Dialog`, `Button`, `TextField`, `StatusMessage`, `Skeleton`); do **not** invent new colours, fonts, or one-off styles.
> **Where aesthetics and accessibility conflict, accessibility (WCAG 2.2 AA) wins.**

## 1. Goal

Add simple, optional **external user accounts and authentication** using **Firebase Authentication (Spark free tier)** so users can sign in with **Google** (one tap) or **Email & Password** without hosting or maintaining any backend server. Keep the application guest-first (100% usable without signing in) and ultra-lightweight by lazy-loading the modular Firebase Auth SDK behind a clean `AuthService` port, establishing a stable user identity (`uid`) ready for per-account cloud progress sync in **R06**.

## 2. Preconditions

- `pnpm check` and `pnpm e2e` are green.
- R01–R04b are complete (`src/config/env.ts`, `src/data/ports.ts`, `src/app/services.ts`, `src/app/Providers.tsx`, `src/features/settings/SettingsPage.tsx`, and the Helder design system in place).

## 3. Architecture & Free-Tier Choice

Why **Firebase Authentication on the Spark plan** fits Spreuken's constraints:

- **Zero self-hosted backend:** Google manages sign-in, session tokens, password hashing, and password-reset emails externally. Spreuken stays a static site hosted on Cloudflare.
- **Free tier (no credit card):** The Firebase Spark plan includes Firebase Authentication for Google Sign-In and Email & Password up to **50,000 Monthly Active Users (MAU)** at €0/month with no credit card required. Never enable Identity Platform upgrades, SMS/phone auth, Cloud Functions, or Firebase Analytics.
- **Built for per-account progress (R06):** Every signed-in user receives a stable, immutable `uid` that maps 1:1 to a single tiny Cloud Firestore document (`users/{uid}`) in R06, protected by Firestore Security Rules using `request.auth.uid`.
- **Lightweight client bundle:** `firebase/app` and `firebase/auth` are dynamically imported (`import(...)`) strictly when `VITE_BACKEND=firebase`. When `VITE_BACKEND=local` (or during guest startup before auth is needed), the core Today screen pays **zero** Firebase bundle weight.
- **Privacy & zero tracking:** Never import `firebase/analytics` or any third-party tracking script. Store no extra profile data beyond what Firebase Auth holds (`uid`, `email`, `displayName`, `providerId`).

## 4. Out of scope

- Saving or syncing progress in Cloud Firestore (`users/{uid}`) and merging guest progress on sign-in — covered in **R06**.
- Choosing which expression types appear on a daily basis (`settings.dailyTypes`) — covered in **R07**.
- Phone/SMS authentication, Apple/GitHub/Microsoft OAuth providers, email-link (passwordless) redirects, or profile avatar/name editing.
- Anonymous Firebase Auth accounts (unauthenticated users remain local guests with zero Firebase network calls).
- PWA service worker, install prompts, or offline precaching (R08).
- Hosting any custom API or Cloud Functions.

---

## 5. Product & UX rules

1. **Guest-first by default:** Signing in is completely optional. Guests can use Today (including Daily History), Browse, Practice, and Settings without ever seeing a login wall or nag banner.
2. **Primary entry point in Settings (`/instellingen`):** Add a clean **Account** `Surface` at the top of `/instellingen` (above *Weergave*). Keep the main navigation bar (`TabBar` / `SideRail`) unchanged at 4 items (*Vandaag*, *Alle*, *Oefenen*, *Instellingen*).
3. **Two simple sign-in methods inside `AuthDialog`:**
   - **Google** (primary, one-tap button): uses `signInWithPopup(auth, googleProvider)`. If the browser blocks popups (`auth/popup-blocked`), fall back gracefully to `signInWithRedirect` (and resolve `getRedirectResult` once on startup) or show a clear Dutch guidance message. Closing the popup (`auth/popup-closed-by-user`) silently cancels loading without showing an error banner.
   - **Email & Password** (secondary in-app form): supports **Inloggen** (default tab/mode), **Account aanmaken** (toggle within the same dialog), and **Wachtwoord vergeten?** (sends a Firebase password-reset email with neutral confirmation copy so account existence is never leaked).
4. **Password manager & mobile friendliness:**
   - Use proper HTML attributes: `type="email"`, `inputMode="email"`, `autoComplete="email"`, `autoComplete="current-password"` (sign-in) or `autoComplete="new-password"` (register), and a clear show/hide password toggle (`IconButton` with `aria-pressed`).
   - Validate email format and minimum password length (≥ 8 characters on registration) client-side before calling Firebase, displaying crisp inline `TextField` errors.
5. **Friendly Dutch errors (zero raw codes):** Every expected Firebase Auth error maps to a typed `AuthErrorCode` union and renders a calm, actionable Dutch message from `src/i18n/nl.ts`. Never expose `auth/...` codes or stack traces in the UI.
6. **Clean sign-out:** Clicking **Uitloggen** ends the external session immediately, announces success via toast (`nl.auth.signedOut`), and leaves the app working smoothly in guest mode.
7. **Self-service account deletion:** Clicking **Account verwijderen** opens a destructive confirmation `Dialog`.
   - Exposes an optional `onBeforeDeleteAccount?: (uid: string) => Promise<void>` callback hook on `AuthProvider` so **R06** can delete `users/{uid}` in Firestore *before* Firebase Auth deletes the account (after Auth deletion, Firestore rules would reject cleanup).
   - If Firebase responds with `auth/requires-recent-login`, map it to `'requires-recent-login'` and show a clear Dutch message instructing the user to log out and sign back in (or re-authenticate) before deleting their account.
8. **Graceful local-only mode (`VITE_BACKEND=local`):** When external auth is disabled, Settings renders a calm informational note in the Account section (no broken sign-in buttons, zero Firebase requests).

---

## 6. Requirements

### R05.1 Dependencies & environment configuration (`src/config/env.ts`, `.env.example`, `.env.e2e`)

1. Install the current stable modular Firebase JS SDK with pnpm:
   ```bash
   pnpm add firebase
   ```
   Read `node_modules/firebase/` types and official modular SDK docs before writing adapter code (do not rely on memory for API names).
2. Update `src/config/env.ts` (Zod-validated, frozen `Env` object):
   - Keep `VITE_BACKEND: z.enum(['local', 'firebase']).default('local')`.
   - Add optional `VITE_AUTH_MODE: z.enum(['auto', 'mock']).default('auto')`:
     - `'auto'` (default): uses `DisabledAuthService` when `VITE_BACKEND=local`, and `FirebaseAuthService` when `VITE_BACKEND=firebase`.
     - `'mock'`: uses a deterministic in-browser `MockAuthService` (backed by `sessionStorage` so page reloads preserve signed-in test state) strictly for Playwright E2E and local UI testing without hitting live Firebase. Reject `VITE_AUTH_MODE=mock` when `VITE_BACKEND=firebase` via `superRefine` so production Firebase builds can never accidentally run mocked auth.
   - Add optional Firebase web config variables:
     - `VITE_FIREBASE_API_KEY`
     - `VITE_FIREBASE_AUTH_DOMAIN`
     - `VITE_FIREBASE_PROJECT_ID`
     - `VITE_FIREBASE_APP_ID`
     - `VITE_FIREBASE_USE_EMULATOR: z.enum(['true', 'false']).default('false')`
   - In `superRefine`, when `VITE_BACKEND === 'firebase'`, require all four `VITE_FIREBASE_*` strings to be non-empty; otherwise throw a clear configuration error naming every missing variable.
3. Update `.env.example` with commented placeholders for the `VITE_FIREBASE_*` keys and a note clarifying that Firebase web config keys are public client identifiers (not server secrets), while `.env.local` stays git-ignored.
4. Update `.env.e2e` to set `VITE_BACKEND=local` and `VITE_AUTH_MODE=mock` so Playwright tests can verify the full account UI deterministically in CI with zero network calls.

### R05.2 Pure domain layer (`src/domain/auth.ts`)

All code in `src/domain/` must remain 100% pure (no React, no Firebase, no DOM, relative imports only, explicit return types and JSDoc on exported functions, ≥ 90% coverage):

```ts
export const AUTH_PROVIDERS = ['google', 'password'] as const;
export type AuthProviderId = (typeof AUTH_PROVIDERS)[number];

export interface AuthUser {
  readonly uid: string;
  readonly email: string | null;
  readonly displayName: string | null;
  readonly providerId: AuthProviderId;
}

export type AuthErrorCode =
  | 'invalid-credentials'
  | 'email-already-in-use'
  | 'weak-password'
  | 'invalid-email'
  | 'too-many-requests'
  | 'popup-closed'
  | 'popup-blocked'
  | 'network-error'
  | 'requires-recent-login'
  | 'auth-disabled'
  | 'unknown';

export type AuthResult<T = void> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly code: AuthErrorCode };
```

Export pure validation helpers:
- `MIN_PASSWORD_LENGTH = 8` (named constant, no magic numbers).
- `normalizeEmail(raw: string): string` — trims whitespace and lowercases.
- `isValidEmailFormat(email: string): boolean` — pragmatic, strict-enough format check (`^[^\s@]+@[^\s@]+\.[^\s@]+$`) without catastrophic backtracking.
- `validateSignInInput(email: string, password: string): { readonly emailError?: 'required' | 'invalid'; readonly passwordError?: 'required' }`
- `validateRegisterInput(email: string, password: string): { readonly emailError?: 'required' | 'invalid'; readonly passwordError?: 'required' | 'too-short' }`
- `getUserLabel(user: AuthUser): string` — returns trimmed `displayName` if non-empty, else `email`, else fallback `'Account'`.

### R05.3 Ports & adapters (`src/data/`)

#### Extend `src/data/ports.ts`

```ts
export type AuthStateListener = (user: AuthUser | null) => void;

export interface AuthService {
  readonly isEnabled: boolean;
  subscribe(listener: AuthStateListener): () => void;
  getCurrentUser(): AuthUser | null;
  signInWithGoogle(): Promise<AuthResult<AuthUser>>;
  signInWithEmail(email: string, password: string): Promise<AuthResult<AuthUser>>;
  registerWithEmail(email: string, password: string): Promise<AuthResult<AuthUser>>;
  sendPasswordReset(email: string): Promise<AuthResult>;
  signOut(): Promise<AuthResult>;
  deleteAccount(): Promise<AuthResult>;
}
```

Rules:
- `AuthService` methods return typed `AuthResult<T>` for all expected user/network errors instead of throwing raw Firebase exceptions into UI components.
- Features (`src/features/auth/`, `src/features/settings/`) import **only** from `@/data/ports` and `@/domain/auth` — never from `firebase/*` or `@/data/firebase/*`.

#### Firebase adapters (`src/data/firebase/`)

1. **`src/data/firebase/firebaseApp.ts`**:
   - Lazily imports `firebase/app` (`initializeApp`, `getApps`, `getApp`) and caches a singleton `Promise<FirebaseApp>` initialized from the validated `FirebaseConfig` object passed in from `services.ts`.
   - Exposes `getFirebaseAuth(config)` which lazily imports `firebase/auth` (`getAuth`, `connectAuthEmulator` when `useEmulator === true`).
   - Never imports `firebase/analytics` or `firebase/firestore` in R05.
2. **`src/data/firebase/authErrors.ts`**:
   - Pure helper `mapFirebaseAuthError(error: unknown): AuthErrorCode` that inspects Firebase error objects (`typeof error === 'object' && error !== null && 'code' in error`) and maps every known Firebase Auth code cleanly (`auth/invalid-credential`, `auth/wrong-password`, `auth/user-not-found`, `auth/email-already-in-use`, `auth/weak-password`, `auth/invalid-email`, `auth/too-many-requests`, `auth/popup-closed-by-user`, `auth/cancelled-popup-request`, `auth/popup-blocked`, `auth/network-request-failed`, `auth/requires-recent-login`) to `AuthErrorCode`, defaulting to `'unknown'` (and logging unexpected errors via `logger.error`).
3. **`src/data/firebase/FirebaseAuthService.ts`**:
   - Implements `AuthService` with `isEnabled = true`.
   - `subscribe(listener)` lazily initializes Firebase Auth, resolves any pending `getRedirectResult` (ignoring benign errors), attaches `onAuthStateChanged`, maps Firebase `User` → `AuthUser` (`providerData[0]?.providerId === 'google.com' ? 'google' : 'password'`), and returns a clean unsubscribe function (handling unmount before the lazy import resolves!).
   - `signInWithGoogle()` sets `prompt: 'select_account'` on `GoogleAuthProvider` and uses `signInWithPopup`; on `auth/popup-blocked`, falls back cleanly or returns `{ ok: false, code: 'popup-blocked' }` (document the verified behaviour for the installed SDK).
   - `signInWithEmail`, `registerWithEmail`, `sendPasswordReset`, `signOut`, `deleteAccount` wrap modular `firebase/auth` calls in `try/catch` and return `AuthResult`.
   - `deleteAccount()` calls `deleteUser(auth.currentUser)`.

#### Local & test adapters (`src/data/local/`, `src/data/memory/`)

1. **`src/data/local/DisabledAuthService.ts`**:
   - `isEnabled = false`.
   - `subscribe(listener)` immediately invokes `listener(null)` and returns a no-op unsubscribe.
   - All mutating methods resolve `{ ok: false, code: 'auth-disabled' }`.
2. **`src/data/memory/InMemoryAuthService.ts`**:
   - Deterministic in-memory adapter for Vitest unit/component tests: supports `initialUser`, simulated error injection (`failNextWith(code)`), call recording, and instant listener notifications.
3. **`src/data/local/MockAuthService.ts`** (used only when `VITE_AUTH_MODE=mock` in `.env.e2e`):
   - Persists the mock `AuthUser` in `sessionStorage` (`spreuken:mock-auth:v1`, validated with Zod via `safeStorage`), supports Google sign-in, email register/sign-in (rejects duplicate email or wrong password realistically), password reset, sign-out, and account deletion.

### R05.4 Composition root & AuthProvider (`src/app/`, `src/features/auth/`)

1. **`src/app/services.ts`**:
   - Extend `Services` with `readonly createAuthService: () => AuthService`.
   - When `env.VITE_BACKEND === 'firebase'`: wire `FirebaseAuthService` with validated Firebase config. (Keep `createProgressRepository` returning `LocalProgressRepository` for now — R06 replaces it with `SyncedProgressRepository` so R05 works end-to-end against real Firebase Auth immediately!)
   - When `env.VITE_BACKEND === 'local'`: return `MockAuthService` if `env.VITE_AUTH_MODE === 'mock'`, otherwise `DisabledAuthService`.
2. **`src/features/auth/AuthProvider.tsx` & `src/features/auth/useAuth.ts`**:
   - Discriminated union state:
     ```ts
     export type AuthState =
       | { readonly status: 'disabled' }
       | { readonly status: 'loading' }
       | { readonly status: 'signed-out' }
       | { readonly status: 'signed-in'; readonly user: AuthUser };
     ```
   - Accepts props: `readonly authService: AuthService`, `readonly onBeforeDeleteAccount?: (uid: string) => Promise<void>`, `readonly children: ReactNode`.
   - Subscribes to `authService.subscribe` in a single `useEffect` with proper cleanup.
   - Exposes via `useAuth()`:
     - `state: AuthState`
     - `signInWithGoogle()`, `signInWithEmail(email, password)`, `registerWithEmail(email, password)`, `sendPasswordReset(email)`, `signOut()`, `deleteAccount()`.
   - Inside `deleteAccount()`: if `state.status === 'signed-in'` and `onBeforeDeleteAccount` is provided, await `onBeforeDeleteAccount(state.user.uid)` *before* calling `authService.deleteAccount()`. If the pre-delete hook fails, abort deletion and return `{ ok: false, code: 'network-error' }` so user data is never orphaned silently.
   - `useAuth()` throws a clear error outside `AuthProvider`.
3. **`src/app/Providers.tsx`**:
   - Provider tree order: `ThemeProvider` → `ClockProvider` → `AuthProvider` → `ProgressProvider` → `ToastProvider`.
   - Placing `AuthProvider` above `ProgressProvider` prepares the exact wiring needed by R06 without refactoring the provider tree later.
4. **Update `src/test/renderWithProviders.tsx`**:
   - Accept optional `authService?: AuthService` (defaulting to `new InMemoryAuthService()`) and return `{ authService, repository, ... }` so component tests can test signed-out, signed-in, loading, and disabled auth states effortlessly.

### R05.5 Account & Login UI (`src/features/auth/`, `src/features/settings/`)

All components must follow Helder (R03b) tokens, stay ≤ ~150 lines each, have one exported component per file, and meet WCAG 2.2 AA:

1. **`src/features/auth/AccountSection.tsx`** (rendered as the first `Surface` on `SettingsPage`):
   - Heading: `h2` (`t-heading text-text`) `"Account"`.
   - **`status === 'loading'`**: renders two `Skeleton` bars (`aria-busy="true"`).
   - **`status === 'disabled'`**: renders quiet explanation (`t-ui text-text-muted`): `nl.auth.localOnlyNotice`.
   - **`status === 'signed-out'`**:
     - Short description (`t-ui text-text-muted`): `nl.auth.signedOutDescription`.
     - Primary `Button` `"Inloggen"` opening `AuthDialog`.
   - **`status === 'signed-in'`**:
     - Clean account identity card (`rounded-lg border border-border bg-surface-sub px-4 py-3`): user icon (`User` from `lucide-react`), `getUserLabel(user)` (`t-ui font-medium text-text`), email (when `displayName` differs from `email`), and a compact pill showing the sign-in method (`Google` or `E-mail`).
     - Action row (`flex flex-wrap items-center gap-3`):
       - Secondary `Button` `"Uitloggen"` (shows loading state while signing out; shows `nl.auth.signedOut` toast on success).
       - Ghost/danger `Button` `"Account verwijderen"` opening `DeleteAccountDialog`.
2. **`src/features/auth/AuthDialog.tsx`**:
   - Uses existing `<Dialog open={open} onClose={onClose} title={...}>`.
   - Three clear modes via discriminated state: `'sign-in' | 'register' | 'reset'`.
   - In `'sign-in'` and `'register'` modes:
     - Top action: full-width secondary/primary `Button` `"Doorgaan met Google"` (clean monochrome/brand-neutral icon or `LogIn` icon — never a third-party external image URL!).
     - Clean hairline divider with centered `"of"` (`t-ui-sm text-text-muted`).
     - `<EmailAuthForm>` with `TextField` for email and password (plus show/hide password toggle `IconButton` with `aria-pressed` and accessible label `"Wachtwoord tonen"` / `"Wachtwoord verbergen"`).
     - Inline `StatusMessage` (`tone="error"`) for auth failures; never swallows errors.
     - Footer links (`type="button"`, `min-h-11` tap target):
       - In `'sign-in'`: `"Wachtwoord vergeten?"` and `"Nog geen account? Maak er een aan"`.
       - In `'register'`: `"Heb je al een account? Log in"`.
   - In `'reset'` mode:
     - Email `TextField`, submit button `"Verstuur herstellink"`, success `StatusMessage` (`tone="success"`): `"Als dit e-mailadres bekend is, ontvang je zo een e-mail om je wachtwoord opnieuw in te stellen."`, and `"Terug naar inloggen"` button.
   - Closing or switching modes resets transient error messages cleanly. On successful sign-in or registration, close the dialog and show a success toast (`nl.auth.signedIn` / `nl.auth.accountCreated`).
3. **`src/features/auth/DeleteAccountDialog.tsx`**:
   - Uses existing `<Dialog open={open} onClose={onClose} title={nl.auth.deleteTitle} destructive>`.
   - Explains clearly that the account is permanently deleted (`nl.auth.deleteDescription`).
   - Inline error `StatusMessage` if deletion fails (e.g. `requires-recent-login`).
   - Footer actions: `"Annuleren"` (`secondary`) and `"Ja, verwijder account"` (`danger`, with `loading` state).
   - On success, closes dialog and shows toast (`nl.auth.accountDeleted`).
4. **Update `src/features/settings/SettingsPage.tsx`**:
   - Place `<AccountSection />` as the first `Surface` directly below `<PageHeader>`, above *Weergave*.

### R05.6 Internationalisation (`src/i18n/nl.ts`)

Add an `auth` namespace to `src/i18n/nl.ts` with exact Dutch copy:

```ts
auth: {
  heading: 'Account',
  localOnlyNotice: 'Inloggen staat uit in de lokale modus. Je voortgang blijft op dit apparaat bewaard.',
  signedOutDescription: 'Log in om je voortgang straks op al je apparaten te bewaren. Zonder account blijft alles gewoon op dit apparaat staan.',
  signInButton: 'Inloggen',
  signOutButton: 'Uitloggen',
  deleteAccountButton: 'Account verwijderen',
  providerGoogle: 'Google',
  providerPassword: 'E-mail',
  signedInAs: (label: string): string => `Ingelogd als ${label}`,
  dialogSignInTitle: 'Inloggen',
  dialogRegisterTitle: 'Account aanmaken',
  dialogResetTitle: 'Wachtwoord herstellen',
  continueWithGoogle: 'Doorgaan met Google',
  orDivider: 'of',
  emailLabel: 'E-mailadres',
  emailPlaceholder: 'naam@voorbeeld.nl',
  passwordLabel: 'Wachtwoord',
  passwordHint: 'Minimaal 8 tekens.',
  showPassword: 'Wachtwoord tonen',
  hidePassword: 'Wachtwoord verbergen',
  submitSignIn: 'Inloggen met e-mail',
  submitRegister: 'Account aanmaken',
  submitReset: 'Verstuur herstellink',
  forgotPassword: 'Wachtwoord vergeten?',
  switchToRegister: 'Nog geen account? Maak er een aan',
  switchToSignIn: 'Heb je al een account? Log in',
  backToSignIn: 'Terug naar inloggen',
  resetSent: 'Als dit e-mailadres bekend is, ontvang je zo een e-mail om je wachtwoord opnieuw in te stellen.',
  signedInToast: 'Je bent ingelogd.',
  accountCreatedToast: 'Je account is aangemaakt.',
  signedOutToast: 'Je bent uitgelogd.',
  accountDeletedToast: 'Je account is verwijderd.',
  deleteTitle: 'Account verwijderen?',
  deleteDescription: 'Je account wordt definitief verwijderd. Deze actie kan niet ongedaan worden gemaakt.',
  deleteConfirm: 'Ja, verwijder account',
  validation: {
    emailRequired: 'Vul je e-mailadres in.',
    emailInvalid: 'Vul een geldig e-mailadres in.',
    passwordRequired: 'Vul je wachtwoord in.',
    passwordTooShort: 'Gebruik minimaal 8 tekens voor je wachtwoord.',
  },
  errors: {
    'invalid-credentials': 'E-mailadres of wachtwoord klopt niet.',
    'email-already-in-use': 'Er bestaat al een account met dit e-mailadres.',
    'weak-password': 'Kies een sterker wachtwoord van minimaal 8 tekens.',
    'invalid-email': 'Vul een geldig e-mailadres in.',
    'too-many-requests': 'Te veel pogingen. Wacht even en probeer het opnieuw.',
    'popup-closed': 'Inloggen geannuleerd.',
    'popup-blocked': 'Je browser blokkeerde het inlogvenster. Sta pop-ups toe of log in met e-mail.',
    'network-error': 'Geen verbinding. Controleer je internet en probeer het opnieuw.',
    'requires-recent-login': 'Log voor de veiligheid eerst opnieuw in voordat je je account verwijdert.',
    'auth-disabled': 'Inloggen is momenteel niet beschikbaar.',
    unknown: 'Inloggen is niet gelukt. Probeer het opnieuw.',
  },
},
```

### R05.7 External setup guide (`docs/firebase-setup.md`)

Create a concise, beginner-friendly guide for the human to provision the free external service in ~5 minutes:
1. Create a Firebase project on the **Spark (free)** plan — explicitly disable Google Analytics during creation and do **not** upgrade to Blaze (no credit card).
2. Register a Web App (`</>`) and copy `apiKey`, `authDomain`, `projectId`, and `appId` into `.env.local` (and Cloudflare Pages environment variables for deployment) alongside `VITE_BACKEND=firebase`.
3. In Firebase Console → **Authentication → Sign-in method**:
   - Enable **Google** (set project support email).
   - Enable **Email/Password** (leave Email Link disabled).
4. In **Authentication → Settings → Authorized domains**: verify `localhost` is listed and add the production Cloudflare Pages domain.
5. Note on Firebase Auth Emulator (`VITE_FIREBASE_USE_EMULATOR=true`) for optional offline local testing.

---

## 7. Tests required

1. **`src/domain/auth.test.ts`** — unit tests (≥ 90% coverage):
   - `normalizeEmail`, `isValidEmailFormat`, `validateSignInInput`, `validateRegisterInput`, `getUserLabel` (with displayName, email only, neither).
2. **`src/config/env.test.ts`** — extend tests:
   - `VITE_BACKEND=local` succeeds without Firebase vars.
   - `VITE_BACKEND=firebase` requires all 4 `VITE_FIREBASE_*` keys and throws a descriptive error listing missing keys.
   - `VITE_BACKEND=firebase` + `VITE_AUTH_MODE=mock` is rejected.
3. **`src/data/firebase/authErrors.test.ts`** — unit tests mapping every known Firebase Auth error code + unknown/non-object errors to `AuthErrorCode`.
4. **`src/data/memory/InMemoryAuthService.test.ts`** — tests subscribe/unsubscribe, Google sign-in, email register/sign-in, password reset, sign-out, delete account, and error injection.
5. **`src/features/auth/AuthProvider.test.tsx`** — tests state transitions (`loading` → `signed-out` → `signed-in` → `signed-out`), `disabled` state, `onBeforeDeleteAccount` invocation order and abort-on-failure behaviour, and cleanup on unmount.
6. **`src/features/auth/AuthDialog.test.tsx`** — unit + `axe` tests:
   - Google sign-in button invokes handler and closes dialog on success; `popup-closed` does not show an error alert.
   - Email sign-in client validation (`aria-invalid`, `role="alert"`), show/hide password toggle (`aria-pressed`), server error display (`invalid-credentials`).
   - Switching between sign-in, register, and password-reset modes; reset confirmation message.
   - Zero `axe` violations across all modes.
7. **`src/features/settings/SettingsPage.test.tsx`** — extend tests for Account section in `disabled`, `loading`, `signed-out`, and `signed-in` states (including sign-out and destructive delete-account confirmation flow), with zero `axe` violations.
8. **`e2e/auth.spec.ts`** — Playwright E2E journeys (mobile + desktop, running against `.env.e2e` with `VITE_AUTH_MODE=mock`):
   - Open `/instellingen` as guest → click "Inloggen" → sign in with Google → reload page → verify signed-in state persists → sign out → verify guest state returns.
   - Create account with Email & Password → test validation error on short password → register successfully → delete account via destructive confirmation dialog → verify returned to signed-out state.
   - Password reset flow shows confirmation message.
   - Zero `@axe-core/playwright` violations on `/instellingen` and inside open `AuthDialog` / `DeleteAccountDialog` in both light and dark modes.

---

## 8. Acceptance criteria (run and report; the human verifies live Firebase & visual items)

1. `pnpm check` (typecheck, lint, format check, unit tests with domain coverage ≥ 90%, content validation) and `pnpm e2e` pass with zero errors or warnings.
2. `pnpm build` succeeds cleanly. Report chunk sizes confirming `firebase` is code-split out of the main Today entry chunk (and verify zero `firebase/analytics` imports anywhere in `dist/`).
3. Zero `firebase` imports inside `src/domain/`, `src/components/`, or `src/features/` (only `src/data/firebase/` and lazy wiring in `src/app/services.ts`).
4. **Human (visual & accessibility):** inspect `/instellingen` and `AuthDialog` / `DeleteAccountDialog` at `320 px`, `390 px`, and `1440 px` in both **light** and **dark** modes — crisp Helder surfaces, ≥ 44×44 px touch targets, clean keyboard focus order and Escape handling, no horizontal overflow.
5. **Human (live Spark verification):** follow `docs/firebase-setup.md`, set `VITE_BACKEND=firebase` in `.env.local`, sign in with Google and with Email & Password, reload to confirm session persistence, sign out, and delete a test account — verify everything works on the Spark free tier with zero billing enabled.

---

## 9. Final report

Report all files created/updated, bundle chunk breakdown (main chunk vs lazy Firebase chunk), domain coverage percentage, command outputs for `pnpm check`, `pnpm build`, and `pnpm e2e`, and any deviation from this document with rationale.
