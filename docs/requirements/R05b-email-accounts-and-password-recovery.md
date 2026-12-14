# R05b — Email & Password Accounts, Password Recovery & Removal of Google Sign-In

> **Before starting:** read `AGENTS.md` completely and follow its agent protocol (plan → wait for "go" → implement → verify → commit → stop).
> This document covers **only** R05b. It supersedes Google Sign-In from R05 and fixes all identified issues across accounts, sign-up, sign-in, password recovery, password change, account deletion, environment wiring, and Firestore sync diagnostics.
> Visual language is defined in R03b ("Helder") — reuse its semantic tokens, typography roles, elevation, and UI primitives (`Surface`, `Dialog`, `Button`, `IconButton`, `TextField`, `StatusMessage`, `Skeleton`); do **not** invent new colours, fonts, or one-off styles.
> **Where aesthetics and accessibility conflict, accessibility (WCAG 2.2 AA) wins.**

> **MANDATORY HUMAN SETUP CHECKPOINT (PHASE B):**
> This task includes an explicit pause gate. After completing **Phase A** (code, tests, and docs passing `pnpm check`, `pnpm build`, and `pnpm e2e`), the implementing agent **MUST STOP**, inspect local config, print clear step-by-step manual setup instructions for the human (Firebase Spark project, Email/Password auth, Dutch password-reset email template, Firestore + `firestore.rules`, `.env.local`, and Cloudflare Pages env vars), and **wait for the human to reply `"go"`** before running **Phase C** (post-setup config validation, live verification guide, and final commit).

---

## 1. Goal & Third-Party Architecture

Make Spreuken's **Email & Password** account system and **Password Recovery** work reliably end-to-end, while **completely removing Google Sign-In** from the codebase, UI, tests, and documentation.

### Third-party account hosting (zero self-stored credentials)

Spreuken **never** stores passwords, hashes, sessions, or user credentials in its own backend or database:

- **External identity provider:** **Firebase Authentication on the Spark (free) plan** (€0/month, no credit card, up to 50,000 MAU) handles account creation, salted password hashing, session persistence, token refresh, password-reset email delivery, and one-time reset code verification (`oobCode`) externally.
- **Allowed sign-in method:** **Email & Password ONLY.** Google Sign-In, Phone/SMS auth, Email Link (passwordless), Anonymous auth, Identity Platform upgrades, Cloud Functions, and Firebase Analytics are **all disabled / excluded**.
- **Per-account cloud progress (R06):** Cloud Firestore on the Spark (free) plan stores strictly one tiny progress document per user at `users/{uid}` (no passwords or PII), enforced by `firestore.rules` via `request.auth.uid == userId`.
- **Static hosting:** Spreuken remains a static SPA on Cloudflare Pages with zero self-hosted servers.

---

## 2. Preconditions

- `pnpm check` and `pnpm e2e` are green on `main`.
- R01–R06 are in place (`src/config/env.ts`, `src/domain/auth.ts`, `src/data/ports.ts`, `src/data/firebase/`, `src/data/synced/`, `src/features/auth/`, `src/features/settings/`, `docs/firebase-setup.md`).

---

## 3. Root-Cause Audit — Issues Identified in the Current Implementation

Every defect below was verified in the existing repository and **must** be resolved by R05b:

1. **Silent fake authentication by default (`src/app/services.ts`, `.env.example`, commit `cf3c1d3`):**
   - When `.env.local` is absent (or Cloudflare Pages env vars are unset), `VITE_BACKEND` defaults to `'local'` and `VITE_AUTH_MODE` defaults to `'auto'`.
   - `createServices()` currently wires `MockAuthService` whenever `VITE_BACKEND === 'local'` and `VITE_AUTH_MODE !== 'disabled'` — even in production builds — with **zero UI indication** that accounts are mocked.
   - Consequence:
     - **Password reset does literally nothing:** `MockAuthService.sendPasswordReset()` immediately returns `{ ok: true }` without sending any email, while the UI tells the user an email is on its way.
     - **Email sign-in always errors** (*"E-mailadres of wachtwoord klopt niet."*) because `sessionStorage` starts empty on every browser session.
     - **Google sign-in** fakes `"Testgebruiker"` (`gebruiker@voorbeeld.nl`) without contacting any real provider.
2. **Unwanted Google Sign-In integration (`src/domain/auth.ts`, `src/data/ports.ts`, `FirebaseAuthService.ts`, `MockAuthService.ts`, `InMemoryAuthService.ts`, `DisabledAuthService.ts`, `AuthProvider.tsx`, `AuthDialog.tsx`, `AccountSection.tsx`, `nl.ts`, `docs/firebase-setup.md`, unit & E2E tests):**
   - Product scope is **Email & Password only**. All Google OAuth code (`GoogleAuthProvider`, `signInWithPopup`, `getRedirectResult`, `"Doorgaan met Google"`, `"of"` divider, `'google'` provider types/labels, and popup error codes) must be completely removed.
3. **Unmapped Firebase errors & misleading Dutch copy (`src/data/firebase/authErrors.ts`, `src/i18n/nl.ts`):**
   - `authErrors.ts` maps only 13 codes. Real-world Firebase setup and runtime errors — including `auth/operation-not-allowed`, `auth/unauthorized-domain`, `auth/configuration-not-found`, `auth/invalid-api-key`, `auth/app-not-authorized`, `auth/user-disabled`, `auth/expired-action-code`, `auth/invalid-action-code`, `auth/user-token-expired`, `auth/invalid-user-token`, `auth/internal-error`, `auth/timeout`, `auth/web-storage-unsupported`, `auth/invalid-continue-uri`, and `auth/unauthorized-continue-uri` — all collapse into `'unknown'`.
   - `nl.auth.errors.unknown` currently says *"Inloggen is niet gelukt. Probeer het opnieuw."* even when the failure came from password reset, registration, password change, sign-out, or account deletion.
4. **Broken / incomplete password recovery (`FirebaseAuthService.ts`, `firebaseApp.ts`, `PasswordResetForm.tsx`, `src/app/router.tsx`):**
   - `auth.languageCode = 'nl'` is never set in `getFirebaseAuth()`, so Firebase sends password-reset emails in **English**.
   - If `sendPasswordResetEmail()` returns `auth/user-not-found`, `authErrors.ts` maps it to `'invalid-credentials'` — showing *"E-mailadres of wachtwoord klopt niet."* on a password-reset form that has no password field, and leaking account existence.
   - `sendPasswordResetEmail()` passes no `actionCodeSettings` (`url` returning to Spreuken), and there is **no in-app password-reset route** (`/account/actie`) handling `?mode=resetPassword&oobCode=...` via `verifyPasswordResetCode` + `confirmPasswordReset`.
   - `PasswordResetForm` never resets `sent` to `false` when the user edits the email or resubmits with an error, causing green success and red error banners to render simultaneously. It also gives no spam-folder guidance or resend cooldown.
   - Signed-in users have no in-settings **"Wachtwoord wijzigen"** flow.
5. **Destructive account-deletion ordering bug & `requires-recent-login` dead end (`AuthProvider.tsx`, `DeleteAccountDialog.tsx`, `FirebaseAuthService.ts`):**
   - `AuthProvider.deleteAccount()` runs `onBeforeDeleteAccount(uid)` (permanently deleting `users/{uid}` in Firestore and local mirror) **before** calling `authService.deleteAccount()` (`deleteUser()`).
   - If the user signed in more than ~5 minutes ago, Firebase rejects `deleteUser()` with `auth/requires-recent-login` — **after their cloud progress has already been permanently wiped** — and the dialog provides no way to re-authenticate in place.
6. **Firebase init/listener resilience, form UX & swallowed Firestore errors (`firebaseApp.ts`, `FirebaseAuthService.ts`, `AuthDialog.tsx`, `EmailAuthForm.tsx`, `SyncedProgressRepository.ts`):**
   - `getFirebaseApp()`, `getFirebaseAuth()`, and `getFirebaseFirestore()` cache rejected Promises permanently (`??=`), so a single transient network/chunk error breaks auth for the entire session until a full reload.
   - `FirebaseAuthService.subscribe()` awaits `getRedirectResult()` before attaching `onAuthStateChanged()`, and if initial `attach()` fails, later sign-in calls never notify React listeners.
   - `AuthDialog` retains the previously typed email after closing and allows dismissing the dialog while an async request is in flight.
   - Registration (`Account aanmaken`) has no **"Herhaal wachtwoord"** confirmation field, making typo lockouts easy.
   - `SyncedProgressRepository` catches Firestore errors with bare `catch {}` blocks (violating `AGENTS.md`), silently hiding missing Firestore databases or unpublished `firestore.rules`.
   - There is no local CLI config validator to verify `.env.local` before testing live Firebase Auth.

---

## 4. Out of Scope

- Google, Apple, GitHub, Microsoft, Phone/SMS, Email-Link (passwordless), or Anonymous authentication.
- Custom self-hosted auth servers, Cloud Functions, custom SMTP servers, or Firebase Blaze / Identity Platform upgrades.
- Email-address change flows, profile avatars, or display-name editing.
- R07 daily expression-type preferences or R08 PWA service worker / install prompt.

---

## 5. Product & UX Rules

1. **Guest-first by default:** Signing in stays 100% optional. Guests can use Today, Daily History, Browse, Practice, and Settings without any login wall or nag banner.
2. **Email & Password only:** Zero Google buttons, zero OAuth popups, zero redirect-result handling anywhere in the UI or code.
3. **Honest environment modes (never silently fake accounts):**
   - `VITE_BACKEND=firebase`: real Firebase Authentication + Cloud Firestore (`FirebaseAuthService` + `FirestoreProgressRepository`).
   - `VITE_BACKEND=local` with `VITE_AUTH_MODE=auto` (default): `DisabledAuthService` — Account section displays a calm local-only notice (`nl.auth.localOnlyNotice`) explaining that accounts are turned off in local mode and progress stays on this device.
   - `VITE_BACKEND=local` with `VITE_AUTH_MODE=mock`: **explicit opt-in only** (used by `.env.e2e` for Playwright and optional local UI testing). Whenever mock auth is active (`authService.isMock === true`), `AccountSection` and `AuthDialog` display a calm, clear `"Demo-modus (lokaal)"` indicator so nobody can ever mistake local mock storage for live Firebase. `env.ts` **rejects** `VITE_AUTH_MODE=mock` when `VITE_BACKEND=firebase` **or** when `MODE === 'production'` (while still allowing `MODE === 'e2e'` for `pnpm build:e2e` / `pnpm e2e` and `MODE === 'development'` for explicit local dev testing).
4. **Sign-in (`Inloggen`) & Registration (`Account aanmaken`) inside `AuthDialog`:**
   - Clean Email & Password form (no Google button, no `"of"` divider).
   - **Sign-in mode (default):** `E-mailadres` (`type="email"`, `inputMode="email"`, `autoComplete="email"`), `Wachtwoord` (`autoComplete="current-password"`, show/hide toggle `IconButton` with `aria-pressed`), primary submit `"Inloggen"`, footer actions `"Wachtwoord vergeten?"` and `"Nog geen account? Maak er een aan"`.
   - **Register mode:** `E-mailadres`, `Wachtwoord` (`autoComplete="new-password"`, hint `"Minimaal 8 tekens."`, show/hide toggle), and **`Herhaal wachtwoord`** (`autoComplete="new-password"`, show/hide toggle), primary submit `"Account aanmaken"`, footer action `"Heb je al een account? Log in"`.
   - Closing the dialog is blocked while a request is in flight (`busy === true`). Closing resets email, passwords, errors, and mode cleanly so stale data never leaks between sessions.
   - When registration returns `email-already-in-use`, display the clear Dutch error alongside a quick button to switch to `Inloggen` (carrying the entered email over).
5. **End-to-end Password Recovery (`Wachtwoord vergeten?` + `/account/actie`):**
   - **Step 1 — Request link (`PasswordResetForm` inside `AuthDialog`):**
     - Validates email format client-side.
     - Sends a Dutch password-reset email via Firebase (`auth.languageCode = 'nl'`, `actionCodeSettings = { url: `${window.location.origin}/instellingen` }`).
     - Treats `auth/user-not-found` identically to success (returns `{ ok: true }` so account existence is never leaked and `"E-mailadres of wachtwoord klopt niet"` is never shown on reset).
     - Editing the email or resubmitting immediately clears any previous success or error banner (never show both at once).
     - Shows clear neutral confirmation (`nl.auth.resetSent`) plus brief spam-folder guidance (`nl.auth.resetSentHint`).
   - **Step 2 — Complete reset in-app (`/account/actie`):**
     - Lazy-loaded route `AccountActionPage` reading `?mode=resetPassword&oobCode=...`.
     - If `mode !== 'resetPassword'` or `oobCode` is missing, renders a calm invalid-link state with a link back to `/instellingen`.
     - Calls `authService.verifyPasswordResetCode(oobCode)` on mount (loading `Skeleton` → form showing the masked/verified email address, `Nieuw wachtwoord` (≥ 8 chars), `Herhaal nieuw wachtwoord`, and primary button `"Nieuw wachtwoord opslaan"`).
     - If the code is expired or invalid (`expired-action-code` / `invalid-action-code`), renders a friendly Dutch explanation and a button to go to `/instellingen` to request a new reset link.
     - On submit, calls `authService.confirmPasswordReset(oobCode, newPassword)` → displays success `StatusMessage` and a primary button `"Ga naar inloggen"` navigating to `/instellingen`.
     - Note: even if the human keeps Firebase's default hosted action page (`/__/auth/action`), `actionCodeSettings.url` sends them smoothly back to `/instellingen` after reset; setting Firebase Console's Custom Action URL to `https://<your-domain>/account/actie` upgrades the link into Spreuken's native Dutch page automatically.
6. **Change Password (`Wachtwoord wijzigen` inside `AccountSection`):**
   - Signed-in users see a secondary action `"Wachtwoord wijzigen"` opening `ChangePasswordDialog`:
     - Fields: `Huidig wachtwoord` (`autoComplete="current-password"`), `Nieuw wachtwoord` (`autoComplete="new-password"`, ≥ 8 chars), `Herhaal nieuw wachtwoord` (`autoComplete="new-password"`), each with accessible show/hide toggle.
     - Re-authenticates with `currentPassword`, then updates password via `updatePassword`, closes dialog, and shows `nl.auth.passwordChangedToast`.
7. **Safe Re-Authenticated Account Deletion (`DeleteAccountDialog`):**
   - Destructive confirmation dialog explicitly states that both the account and synced progress are permanently deleted, and requires the user's **current password** (`Huidig wachtwoord`) before enabling confirmation.
   - Strict atomic ordering inside `AuthProvider.deleteAccount(currentPassword)`:
     1. Call `authService.reauthenticateWithPassword(currentPassword)` **FIRST**. If it fails (e.g. `invalid-credentials`, `too-many-requests`, `network-error`), abort immediately — **zero Firestore or local data is deleted**.
     2. Only after re-authentication succeeds, await `onBeforeDeleteAccount(uid)` to delete `users/{uid}` in Firestore and clear local mirrors. If this step fails, abort before deleting the Firebase Auth user so the user can retry without losing access to clean up their document.
     3. Immediately call `authService.deleteAccount()` (`deleteUser(auth.currentUser)`), which now succeeds reliably because the session was just re-authenticated.
8. **Friendly, context-accurate Dutch errors (zero raw codes):**
   - Every expected Firebase Auth error maps to a typed `AuthErrorCode` and calm Dutch copy in `src/i18n/nl.ts`.
   - `nl.auth.errors.unknown` uses context-neutral copy (`"Er ging iets mis. Probeer het opnieuw."`) rather than assuming login.

---

## 6. Execution Phases (Including Mandatory Human Setup Checkpoint)

This requirement document **must** be executed in three explicit phases.

### Phase A — Code, Tests & Setup Documentation

1. Implement `R05b.1` through `R05b.10` in small, clean steps (running `pnpm check` after each logical step).
2. Verify `pnpm check`, `pnpm build`, and `pnpm e2e` are all green with zero errors/warnings.
3. Verify zero Google Sign-In references remain in `src/`, `e2e/`, `docs/firebase-setup.md`, and `README.md`.

### Phase B — MANDATORY STOP FOR MANUAL HUMAN SETUP

**STOP HERE before finishing or committing final live-verified status.**

After Phase A passes locally:

1. Check whether `.env.local` exists and run `pnpm validate:firebase` (without ever printing raw API keys or secrets).
2. Present the human with the **exact manual setup checklist** below (adapting only to note any items already detected in `.env.local`) and **ask the human to complete the manual steps and reply `"go"` to proceed to Phase C**:

   1. **Create a free Firebase Spark project** at [Firebase Console](https://console.firebase.google.com/):
      - Click **Add project**, name it (e.g. `spreuken`), turn **Google Analytics OFF**, and create it.
      - Confirm the plan stays **Spark (€0/month)** — do **not** add a billing account or upgrade to Blaze.
   2. **Register a Web App (`</>`)**:
      - Project overview → click the Web icon (`</>`), enter a nickname (e.g. `Spreuken Web`), leave Firebase Hosting unchecked, click **Register app**.
      - Copy the four public client identifiers from `firebaseConfig`: `apiKey`, `authDomain`, `projectId`, `appId`.
   3. **Enable Email/Password ONLY in Firebase Authentication**:
      - Go to **Build → Authentication → Get started → Sign-in method**.
      - Click **Email/Password** → toggle **Email/Password ON** → leave **Email link (passwordless sign-in) OFF** → click **Save**.
      - Ensure **Google**, **Phone**, and **Anonymous** remain **OFF** (if Google was previously enabled, disable it).
   4. **Configure Authorized Domains**:
      - Go to **Build → Authentication → Settings → Authorized domains**.
      - Confirm `localhost` is present; add `127.0.0.1` (if used locally), your Cloudflare Pages domain (`<project>.pages.dev`), and any custom domain.
   5. **Configure Dutch Password-Reset Email Template**:
      - Go to **Build → Authentication → Templates → Password reset**.
      - Set **Template language** to **Dutch (Nederlands)**.
      - *(Recommended for native in-app reset)* Click **Customize action URL** and set it to `https://<your-production-domain>/account/actie` (once deployed; for local testing, Firebase's default action page will still redirect cleanly back to `http://localhost:5173/instellingen`).
      - Click **Save**.
   6. **Create Cloud Firestore on Spark & Publish Rules**:
      - Go to **Build → Firestore Database → Create database** → Standard edition on **Spark (free)** → pick EU region (`eur3` or `europe-west4`) → **Start in production mode**.
      - Open the **Rules** tab, paste the exact contents of [`firestore.rules`](../../firestore.rules), and click **Publish**.
   7. **Add environment variables locally (`.env.local`) and in Cloudflare Pages**:
      - Create `.env.local` in the repo root (git-ignored):
        ```dotenv
        VITE_BACKEND=firebase
        VITE_FIREBASE_API_KEY=<your-api-key>
        VITE_FIREBASE_AUTH_DOMAIN=<your-project>.firebaseapp.com
        VITE_FIREBASE_PROJECT_ID=<your-project-id>
        VITE_FIREBASE_APP_ID=<your-app-id>
        ```
      - In **Cloudflare Pages → Settings → Environment variables** (Production, and Preview if desired), add the exact same 5 variables, then trigger a new deployment (Vite embeds `VITE_*` variables at build time).

3. **Wait silently for the human to reply `"go"`** (or ask questions if they hit an issue in Firebase Console). Do **not** proceed to Phase C until the human confirms.

### Phase C — Post-Setup Verification & Commit

Once the human replies `"go"`:

1. Run `pnpm validate:firebase` to verify `.env.local` syntax and non-empty Firebase identifiers (masking values in output).
2. Run `pnpm check`, `pnpm build` (confirming Firebase code-splitting and zero `firebase/analytics` or Google provider imports), and `pnpm e2e`.
3. Provide a short live smoke-test checklist for the human to run in `pnpm dev` (and on Cloudflare Pages once deployed):
   - Create an account with Email & Password → confirm signed-in state & sync status (`"Gesynchroniseerd met je account"`).
   - Reload page → confirm session & synced progress persist.
   - Sign out → sign back in with email & password.
   - Click **Wachtwoord vergeten?** → confirm Dutch reset email arrives (check Spam if needed) → complete reset → sign in with the new password.
   - Click **Wachtwoord wijzigen** → change password → verify success toast.
   - Click **Account verwijderen** → test wrong password (verifies zero data loss) → enter correct password → confirm Firestore `users/{uid}` and Firebase Auth user are both deleted cleanly.
4. Commit all changes with Conventional Commits (`feat(auth): ...` / `fix(auth): ...` / `docs: ...`) and stop.

---

## 7. Detailed Technical Requirements

### R05b.1 Environment configuration & service wiring (`src/config/env.ts`, `src/app/services.ts`, `.env.example`, `.env.e2e`)

1. **`src/config/env.ts`**:
   - Keep `VITE_BACKEND: z.enum(['local', 'firebase']).default('local')`.
   - Keep `VITE_AUTH_MODE: z.enum(['auto', 'mock', 'disabled']).default('auto')`.
   - Update `parseEnv(raw: Record<string, unknown>, mode?: string): Env` (defaulting `mode` to `import.meta.env.MODE` at module init):
     - Reject `VITE_AUTH_MODE === 'mock'` when `VITE_BACKEND === 'firebase'`.
     - Reject `VITE_AUTH_MODE === 'mock'` when `mode === 'production'` (prevents mock auth from ever shipping in production builds while still permitting `mode === 'e2e'` for `pnpm build:e2e` and `mode === 'development'` for explicit local UI testing).
     - Keep strict non-empty validation for all four `VITE_FIREBASE_*` keys when `VITE_BACKEND === 'firebase'`.
2. **`src/app/services.ts`**:
   - Restore honest default behavior in `case 'local'`:
     - `const useMock = env.VITE_AUTH_MODE === 'mock';`
     - `createAuthService: () => (useMock ? new MockAuthService() : new DisabledAuthService())`
     - `createRemoteProgressRepository: () => (useMock ? new MockRemoteProgressRepository() : null)`
   - Thus `VITE_BACKEND=local` + `VITE_AUTH_MODE=auto` (or `'disabled'`) uses `DisabledAuthService` and local-only storage — never silent fake accounts.
3. **`.env.example`**:
   - Update comments to state clearly:
     - `VITE_BACKEND=local` with `VITE_AUTH_MODE=auto` keeps accounts off (local-only guest mode).
     - `VITE_AUTH_MODE=mock` is strictly for local UI testing / Playwright E2E (`pnpm e2e`).
     - `VITE_BACKEND=firebase` enables real external Email & Password accounts and Firestore cloud sync (Spark free tier).
4. **`.env.e2e`**:
   - Keep `VITE_BACKEND=local` and `VITE_AUTH_MODE=mock` (built with `vite build --mode e2e`).

### R05b.2 Pure domain layer (`src/domain/auth.ts`)

All code in `src/domain/` stays 100% pure (no React, no Firebase, no DOM, relative imports only, explicit return types and JSDoc on exported functions, ≥ 90% coverage):

1. Remove Google provider concepts (`AUTH_PROVIDERS` containing `'google'`, `AuthProviderId` union with `'google'`, `'popup-closed'`, `'popup-blocked'`).
2. Simplify `AuthUser`:
   ```ts
   export interface AuthUser {
     readonly uid: string;
     readonly email: string | null;
     readonly displayName: string | null;
   }
   ```
3. Expand `AuthErrorCode` to cover all real Firebase Email & Password, recovery, session, and config errors:
   ```ts
   export type AuthErrorCode =
     | 'invalid-credentials'
     | 'email-already-in-use'
     | 'weak-password'
     | 'invalid-email'
     | 'too-many-requests'
     | 'network-error'
     | 'requires-recent-login'
     | 'operation-not-allowed'
     | 'unauthorized-domain'
     | 'configuration-error'
     | 'user-disabled'
     | 'expired-action-code'
     | 'invalid-action-code'
     | 'session-expired'
     | 'auth-disabled'
     | 'unknown';
   ```
4. Add pure validation & URL parsing helpers (with named constants, no magic numbers):
   - Keep `MIN_PASSWORD_LENGTH = 8`, `normalizeEmail`, `isValidEmailFormat`, `validateEmailInput`, `validateSignInInput`, `getUserLabel`.
   - `export type ConfirmPasswordValidationError = 'required' | 'mismatch';`
   - `validateConfirmPassword(password: string, confirmPassword: string): ConfirmPasswordValidationError | undefined`
   - Update `validateRegisterInput(email: string, password: string, confirmPassword: string)` returning `{ readonly emailError?: EmailValidationError; readonly passwordError?: RegisterPasswordValidationError; readonly confirmPasswordError?: ConfirmPasswordValidationError }`.
   - `validateNewPasswordInput(newPassword: string, confirmPassword: string)` returning `{ readonly passwordError?: RegisterPasswordValidationError; readonly confirmPasswordError?: ConfirmPasswordValidationError }`.
   - `validateChangePasswordInput(currentPassword: string, newPassword: string, confirmPassword: string)` returning `{ readonly currentPasswordError?: SignInPasswordValidationError; readonly newPasswordError?: RegisterPasswordValidationError; readonly confirmPasswordError?: ConfirmPasswordValidationError }`.
   - `parseAccountActionParams(search: string)`: parses `URLSearchParams` into a discriminated union:
     ```ts
     export type AccountActionParams =
       | { readonly kind: 'reset-password'; readonly oobCode: string }
       | { readonly kind: 'invalid' };
     ```
     Returns `{ kind: 'reset-password', oobCode }` strictly when `mode === 'resetPassword'` and `oobCode` is a non-empty trimmed string; otherwise `{ kind: 'invalid' }`.

### R05b.3 Ports & Adapters (`src/data/`)

#### Update `src/data/ports.ts`

Update `AuthService` (removing `signInWithGoogle` and adding password-recovery completion, password re-authentication, password change, and explicit `isMock` flag):

```ts
export type AuthStateListener = (user: AuthUser | null) => void;

export interface AuthService {
  readonly isEnabled: boolean;
  readonly isMock: boolean;
  subscribe(listener: AuthStateListener): () => void;
  getCurrentUser(): AuthUser | null;
  signInWithEmail(email: string, password: string): Promise<AuthResult<AuthUser>>;
  registerWithEmail(email: string, password: string): Promise<AuthResult<AuthUser>>;
  sendPasswordReset(email: string): Promise<AuthResult>;
  verifyPasswordResetCode(oobCode: string): Promise<AuthResult<string>>;
  confirmPasswordReset(oobCode: string, newPassword: string): Promise<AuthResult>;
  reauthenticateWithPassword(currentPassword: string): Promise<AuthResult>;
  changePassword(currentPassword: string, newPassword: string): Promise<AuthResult>;
  signOut(): Promise<AuthResult>;
  deleteAccount(): Promise<AuthResult>;
}
```

#### Update `src/data/firebase/firebaseApp.ts`

1. Clear cached singleton promises (`appPromise`, `authPromise`, `firestorePromise`) in `.catch(...)` before rethrowing so transient network/chunk errors recover cleanly on retry!
2. Set `auth.languageCode = 'nl'` immediately after `getAuth(app)` so Firebase sends password-reset emails in Dutch.
3. Never import `firebase/analytics`.

#### Update `src/data/firebase/authErrors.ts`

Map all verified Firebase v13 `AuthErrorCodes`:
- `'auth/invalid-credential'`, `'auth/invalid-login-credentials'`, `'auth/wrong-password'`, `'auth/user-not-found'` → `'invalid-credentials'`
- `'auth/email-already-in-use'` → `'email-already-in-use'`
- `'auth/weak-password'` → `'weak-password'`
- `'auth/invalid-email'` → `'invalid-email'`
- `'auth/too-many-requests'` → `'too-many-requests'`
- `'auth/network-request-failed'`, `'auth/timeout'` → `'network-error'`
- `'auth/requires-recent-login'` → `'requires-recent-login'`
- `'auth/operation-not-allowed'` → `'operation-not-allowed'`
- `'auth/unauthorized-domain'`, `'auth/unauthorized-continue-uri'`, `'auth/invalid-continue-uri'` → `'unauthorized-domain'`
- `'auth/invalid-api-key'`, `'auth/app-not-authorized'`, `'auth/configuration-not-found'`, `'auth/auth-domain-config-required'`, `'auth/invalid-app-id'` → `'configuration-error'`
- `'auth/user-disabled'` → `'user-disabled'`
- `'auth/expired-action-code'` → `'expired-action-code'`
- `'auth/invalid-action-code'` → `'invalid-action-code'`
- `'auth/user-token-expired'`, `'auth/invalid-user-token'` → `'session-expired'`
- Anything else → log with `logger.error('Unexpected Firebase Auth error', error)` and return `'unknown'`.
- Export a small helper `isFirebaseErrorCode(error: unknown, targetCode: string): boolean` so `sendPasswordReset` can safely check `auth/user-not-found` and return neutral `{ ok: true, value: undefined }`.

#### Update `src/data/firebase/FirebaseAuthService.ts`

1. `readonly isEnabled = true`, `readonly isMock = false`.
2. **Remove all Google OAuth code** (`GoogleAuthProvider`, `signInWithPopup`, `signInWithRedirect`, `getRedirectResult`, `redirectResolved`).
3. Maintain an internal `listeners = new Set<AuthStateListener>()` and a helper `notifyListeners(next: AuthUser | null)` + lazy shared Firebase `onAuthStateChanged` attachment:
   - `subscribe(listener)` attaches `onAuthStateChanged` immediately (no blocking `getRedirectResult`), notifies listeners on every Firebase auth change, and also allows `signInWithEmail` / `registerWithEmail` / `signOut` / `deleteAccount` to call `notifyListeners(...)` and re-attempt listener attachment if initial startup failed transiently.
4. `sendPasswordReset(email)`:
   - Normalize email.
   - Build `actionCodeSettings`: when `typeof window !== 'undefined' && window.location.origin.startsWith('http')`, pass `{ url: `${window.location.origin}/instellingen` }`.
   - Call `sendPasswordResetEmail(auth, normalized, actionCodeSettings)`.
   - In `catch`: if `isFirebaseErrorCode(error, 'auth/user-not-found')`, return `{ ok: true, value: undefined }` (neutral anti-enumeration behavior; never show `"E-mailadres of wachtwoord klopt niet"`). Otherwise return `{ ok: false, code: mapFirebaseAuthError(error) }`.
5. `verifyPasswordResetCode(oobCode)`: calls Firebase `verifyPasswordResetCode(auth, oobCode.trim())` and returns `{ ok: true, value: email }` or mapped `AuthErrorCode` (`expired-action-code` / `invalid-action-code` / etc.).
6. `confirmPasswordReset(oobCode, newPassword)`: calls Firebase `confirmPasswordReset(auth, oobCode.trim(), newPassword)` and returns `{ ok: true, value: undefined }` or mapped `AuthErrorCode`.
7. `reauthenticateWithPassword(currentPassword)`:
   - Requires `auth.currentUser` and `auth.currentUser.email`; otherwise returns `{ ok: false, code: 'requires-recent-login' }`.
   - Builds `EmailAuthProvider.credential(auth.currentUser.email, currentPassword)` and awaits `reauthenticateWithCredential(auth.currentUser, credential)`.
8. `changePassword(currentPassword, newPassword)`:
   - First runs `reauthenticateWithPassword(currentPassword)`; if `!reauth.ok`, returns `reauth`.
   - Calls `updatePassword(auth.currentUser, newPassword)` and returns `{ ok: true, value: undefined }` or mapped `AuthErrorCode`.
9. `deleteAccount()`: calls `deleteUser(auth.currentUser)`, clears `currentUser`, notifies listeners, returns `{ ok: true, value: undefined }` or mapped `AuthErrorCode`.

#### Update local & test adapters (`DisabledAuthService.ts`, `MockAuthService.ts`, `InMemoryAuthService.ts`)

1. **`DisabledAuthService.ts`**: `isEnabled = false`, `isMock = false`; implement all new `AuthService` methods returning `{ ok: false, code: 'auth-disabled' }`. Remove `signInWithGoogle`.
2. **`MockAuthService.ts`**: `isEnabled = true`, `isMock = true`; remove `signInWithGoogle` and `MOCK_GOOGLE_USER`; persist reset codes in `sessionStorage` (`spreuken:mock-auth-resets:v1`, Zod-validated) so:
   - `sendPasswordReset(email)` records a deterministic mock code (e.g. `mock-reset-<email>` or last generated code) if the account exists and always returns `{ ok: true, value: undefined }` (matching Firebase's anti-enumeration behavior!).
   - `verifyPasswordResetCode(oobCode)` validates the stored code (or rejects expired/unknown codes with `'invalid-action-code'` / `'expired-action-code'`).
   - `confirmPasswordReset(oobCode, newPassword)` updates the account's password in mock storage and consumes the code so reusing it fails with `'invalid-action-code'`.
   - `reauthenticateWithPassword(currentPassword)` verifies `currentPassword` against the stored mock account (returning `'invalid-credentials'` on mismatch).
   - `changePassword(currentPassword, newPassword)` verifies `currentPassword`, checks `MIN_PASSWORD_LENGTH`, and updates the stored password.
3. **`InMemoryAuthService.ts`**: `isEnabled = true`, `isMock = false`; remove `signInWithGoogle`; support `verifyPasswordResetCode`, `confirmPasswordReset`, `reauthenticateWithPassword`, `changePassword`, call recording, and `failNextWith(code)` for deterministic unit/component testing.

### R05b.4 Synced progress error diagnostics (`src/data/synced/SyncedProgressRepository.ts`)

Replace bare `catch {}` blocks in `hydrateOnSignIn()` (lines 130, 146, 166) with `catch (error: unknown)` that logs non-offline failures via `logger.error('Cloud progress sync failed during sign-in hydration', error)` (while still returning `{ outcome: 'offline-fallback', ... }` gracefully so the app stays usable offline). Never swallow errors silently.

### R05b.5 AuthProvider & useAuth (`src/features/auth/AuthProvider.tsx`, `src/features/auth/useAuth.ts`)

1. Remove `signInWithGoogle` from `AuthContextValue` and `AuthProvider`.
2. Expose `isMock: authService.isMock`, `verifyPasswordResetCode`, `confirmPasswordReset`, and `changePassword`.
3. Update `deleteAccount(currentPassword: string): Promise<AuthResult>`:
   ```ts
   const deleteAccount = async (currentPassword: string): Promise<AuthResult> => {
     if (state.status !== 'signed-in') {
       return { ok: false, code: 'requires-recent-login' };
     }

     const reauth = await authService.reauthenticateWithPassword(currentPassword);
     if (!reauth.ok) {
       return reauth;
     }

     if (onBeforeDeleteAccount) {
       try {
         await onBeforeDeleteAccount(state.user.uid);
       } catch (error: unknown) {
         logger.error('Pre-delete account hook failed; aborting account deletion', error);
         return { ok: false, code: 'network-error' };
       }
     }

     return authService.deleteAccount();
   };
   ```
   This guarantees Firestore data is **never** wiped if re-authentication fails!

### R05b.6 Account & Auth UI (`src/features/auth/`, `src/app/router.tsx`)

Keep every component ≤ ~150 lines, one exported component per file, Helder semantic tokens only, WCAG 2.2 AA, ≥ 44×44 px touch targets:

1. **`src/features/auth/AccountSection.tsx`**:
   - Remove `getProviderLabel` and Google/E-mail provider pill (all accounts are Email & Password).
   - When `isMock` is `true`, display a subtle, calm pill/notice (`nl.auth.mockModeBadge` / `nl.auth.mockModeNotice`) so local/E2E demo mode is unmistakably labeled.
   - When `status === 'signed-in'`:
     - Identity card showing `User` icon and `getUserLabel(state.user)` (the user's email address).
     - `SyncStatusIndicator`.
     - Action row: `Uitloggen` (`secondary`), `Wachtwoord wijzigen` (`secondary`, opens `ChangePasswordDialog`), and `Account verwijderen` (`ghost` danger, opens `DeleteAccountDialog`).
2. **`src/features/auth/AuthDialog.tsx`**:
   - Remove Google button, `LogIn` Google icon, `"of"` divider, and `handleGoogleSignIn`.
   - Modes: `'sign-in' | 'register' | 'reset'`.
   - Block closing (`onClose` no-op) while `submitting === true`.
   - On close, reset `mode` to `'sign-in'`, clear `email` to `''`, clear `errorCode`, and bump `formSessionKey`.
   - When `mode === 'register'` and `errorCode === 'email-already-in-use'`, show the error `StatusMessage` plus an inline button `"Log in met dit e-mailadres"` that switches to `'sign-in'` keeping `email` populated.
3. **`src/features/auth/EmailAuthForm.tsx`**:
   - In `'sign-in'` mode: Email + Password (`autoComplete="current-password"`) + show/hide toggle + submit `"Inloggen"`.
   - In `'register'` mode: Email + Password (`autoComplete="new-password"`, hint `"Minimaal 8 tekens."`) + **`Herhaal wachtwoord`** (`autoComplete="new-password"`) + show/hide toggles + submit `"Account aanmaken"`.
   - Validate via `validateSignInInput` / `validateRegisterInput` before calling `onSubmit`.
4. **`src/features/auth/PasswordResetForm.tsx`**:
   - Clear `sent` and `errorCode` immediately when the user edits `email` or clicks submit (never show success and error banners simultaneously).
   - Display `nl.auth.resetSent` and `nl.auth.resetSentHint` (check spam/junk folder) on success.
   - Include a brief resend cooldown or clear resend button state so users don't accidentally spam requests.
5. **`src/features/auth/ChangePasswordDialog.tsx`** (new):
   - `<Dialog open={open} onClose={handleClose} title={nl.auth.changePasswordTitle}>`.
   - Fields: `Huidig wachtwoord`, `Nieuw wachtwoord` (≥ 8 chars), `Herhaal nieuw wachtwoord` (all with accessible show/hide toggles).
   - Client validation via `validateChangePasswordInput`.
   - Calls `changePassword(currentPassword, newPassword)`. Shows inline `StatusMessage` on error; on success closes dialog, clears fields, and shows `nl.auth.passwordChangedToast`.
   - Blocks closing while submitting.
6. **`src/features/auth/DeleteAccountDialog.tsx`**:
   - Explains permanent deletion of account and synced progress (`nl.auth.deleteDescription`).
   - Adds controlled `Huidig wachtwoord` `TextField` (`autoComplete="current-password"`, show/hide toggle) with inline validation if empty.
   - Calls `deleteAccount(currentPassword)`. Clears password field on close. Blocks closing while deleting.
7. **`src/features/auth/AccountActionPage.tsx`** (new) & **`src/app/router.tsx`**:
   - Add lazy route `{ path: 'account/actie', errorElement: <RouterErrorElement />, lazy: ... }` in `createAppRoutes()`.
   - Uses `useSearchParams()` + `parseAccountActionParams(search)`.
   - Handles states via discriminated union: `'invalid-link' | 'disabled' | 'verifying' | 'ready' | 'code-error' | 'completed'`.
   - In `'ready'` state: displays the verified email address, `Nieuw wachtwoord`, `Herhaal nieuw wachtwoord`, inline validation, and submit button `"Nieuw wachtwoord opslaan"`.
   - In `'completed'` state: shows success `StatusMessage` (`nl.auth.resetCompleteMessage`) and a primary `<Button>` / link to `/instellingen` (`nl.auth.goToSignIn`).
   - Accessible `<PageHeader>`, `useDocumentTitle`, zero `axe` violations in light and dark modes.

### R05b.7 Internationalisation (`src/i18n/nl.ts`)

1. Remove Google-specific keys (`providerGoogle`, `providerPassword`, `continueWithGoogle`, `orDivider`, `errors['popup-closed']`, `errors['popup-blocked']`).
2. Update / add exact Dutch copy under `nl.auth`:
   - `mockModeBadge: 'Demo-modus (lokaal)'`
   - `mockModeNotice: 'Je test met lokale demo-accounts. Er worden geen echte e-mails verstuurd.'`
   - `signedOutDescription: 'Maak een account aan of log in met je e-mailadres om je voortgang op al je apparaten te bewaren. Zonder account blijft alles op dit apparaat staan.'`
   - `confirmPasswordLabel: 'Herhaal wachtwoord'`
   - `currentPasswordLabel: 'Huidig wachtwoord'`
   - `newPasswordLabel: 'Nieuw wachtwoord'`
   - `confirmNewPasswordLabel: 'Herhaal nieuw wachtwoord'`
   - `submitSignIn: 'Inloggen'`
   - `switchToSignInWithEmail: 'Log in met dit e-mailadres'`
   - `resetSent: 'Als dit e-mailadres bekend is, ontvang je zo een e-mail om je wachtwoord opnieuw in te stellen.'`
   - `resetSentHint: 'Geen e-mail gezien? Controleer ook je ongewenste e-mail (spam).'`
   - `changePasswordButton: 'Wachtwoord wijzigen'`
   - `changePasswordTitle: 'Wachtwoord wijzigen'`
   - `changePasswordSubmit: 'Wachtwoord opslaan'`
   - `passwordChangedToast: 'Je wachtwoord is gewijzigd.'`
   - `deleteDescription: 'Je account en opgeslagen voortgang worden definitief verwijderd. Vul je huidige wachtwoord in om te bevestigen.'`
   - `actionPageTitle: 'Wachtwoord herstellen'`
   - `actionPageEyebrow: 'Account'`
   - `actionVerifying: 'Herstellink controleren…'`
   - `actionForEmail: (email: string): string => \`Kies een nieuw wachtwoord voor ${email}.\``
   - `actionSubmit: 'Nieuw wachtwoord opslaan'`
   - `actionInvalidLink: 'Deze herstellink is ongeldig of onvolledig. Vraag een nieuwe herstellink aan via Instellingen.'`
   - `actionExpiredLink: 'Deze herstellink is verlopen of al gebruikt. Vraag een nieuwe herstellink aan.'`
   - `actionSuccess: 'Je wachtwoord is opnieuw ingesteld. Je kunt nu inloggen met je nieuwe wachtwoord.'`
   - `goToSettings: 'Naar instellingen'`
   - `goToSignIn: 'Ga naar inloggen'`
   - `validation`: add `confirmPasswordRequired: 'Herhaal je wachtwoord.'`, `passwordMismatch: 'De wachtwoorden komen niet overeen.'`, `currentPasswordRequired: 'Vul je huidige wachtwoord in.'`.
   - `errors`:
     - `'invalid-credentials': 'E-mailadres of wachtwoord klopt niet.'`
     - `'email-already-in-use': 'Er bestaat al een account met dit e-mailadres.'`
     - `'weak-password': 'Kies een sterker wachtwoord van minimaal 8 tekens.'`
     - `'invalid-email': 'Vul een geldig e-mailadres in.'`
     - `'too-many-requests': 'Te veel pogingen. Wacht even en probeer het opnieuw.'`
     - `'network-error': 'Geen verbinding. Controleer je internet en probeer het opnieuw.'`
     - `'requires-recent-login': 'Log voor de veiligheid eerst opnieuw in en probeer het daarna nog een keer.'`
     - `'operation-not-allowed': 'Inloggen met e-mail en wachtwoord staat nog niet aan in de accountinstellingen.'`
     - `'unauthorized-domain': 'Dit domein heeft nog geen toestemming om in te loggen. Controleer de geautoriseerde domeinen.'`
     - `'configuration-error': 'De accountconfiguratie is onvolledig of ongeldig. Controleer de Firebase-instellingen.'`
     - `'user-disabled': 'Dit account is uitgeschakeld.'`
     - `'expired-action-code': 'Deze herstellink is verlopen. Vraag een nieuwe herstellink aan.'`
     - `'invalid-action-code': 'Deze herstellink is ongeldig of al gebruikt. Vraag een nieuwe herstellink aan.'`
     - `'session-expired': 'Je sessie is verlopen. Log opnieuw in.'`
     - `'auth-disabled': 'Accounts staan uit in deze omgeving.'`
     - `unknown: 'Er ging iets mis. Probeer het opnieuw.'`

### R05b.8 Setup documentation & troubleshooting (`docs/firebase-setup.md`, `README.md`)

1. Rewrite `docs/firebase-setup.md` for **Email & Password ONLY**:
   - Remove all Google Sign-In setup instructions; explicitly instruct keeping Google, Phone, Email Link, and Anonymous **OFF**.
   - Add step-by-step instructions for setting **Password reset** email template language to **Dutch (Nederlands)** and optionally setting the Custom Action URL to `https://<your-domain>/account/actie`.
   - Add a clear **Cloudflare Pages** reminder that Vite embeds `VITE_*` variables at build time (so a new deployment is required after adding/changing env vars).
   - Add a **Troubleshooting** table mapping common symptoms (e.g. *"Accounts staan uit"*, `operation-not-allowed`, `unauthorized-domain`, reset email not arriving / in Spam, sync failing with `permission-denied`) to the exact fix.
2. Update `README.md` to reflect that `VITE_BACKEND=local` defaults to local-only guest mode (accounts off unless `VITE_AUTH_MODE=mock` or `VITE_BACKEND=firebase` is configured), and document the new `pnpm validate:firebase` script.

### R05b.9 Cross-platform config checker script (`scripts/check-firebase-config.ts`, `package.json`)

1. Add `scripts/check-firebase-config.ts` (using Node built-ins + relative imports only, no extra dependencies) and `"validate:firebase": "tsx scripts/check-firebase-config.ts"` in `package.json`.
2. Reads `.env.local` (if present), checks:
   - `VITE_BACKEND === 'firebase'`
   - `VITE_AUTH_MODE !== 'mock'`
   - All four `VITE_FIREBASE_*` keys are non-empty, not placeholder strings (`your-...`), `authDomain` looks like a valid hostname, and `appId` matches Firebase web app ID shape (`1:...:web:...`).
3. Prints a clear pass/fail checklist **without ever printing full API keys** (masks values to first 4 + last 2 characters) and exits with non-zero code on missing/invalid config.

### R05b.10 Tests required

1. **`src/domain/auth.test.ts`** (≥ 90% coverage):
   - Test `validateRegisterInput` (missing/short password, missing/mismatched confirmPassword), `validateNewPasswordInput`, `validateChangePasswordInput`, `parseAccountActionParams` (valid `resetPassword`, missing `oobCode`, wrong `mode`, empty query), and `getUserLabel`.
2. **`src/config/env.test.ts` & `src/app/services.test.ts`**:
   - `VITE_BACKEND=local` + `VITE_AUTH_MODE=auto` creates `DisabledAuthService` and `null` remote repo (never `MockAuthService`).
   - `VITE_BACKEND=local` + `VITE_AUTH_MODE=mock` creates `MockAuthService` (`isMock === true`) in `development` / `e2e`, and throws in `production` mode.
   - `VITE_BACKEND=firebase` + `VITE_AUTH_MODE=mock` throws.
3. **`src/data/firebase/authErrors.test.ts`**:
   - Test every mapped Firebase error code (`operation-not-allowed`, `unauthorized-domain`, `configuration-error`, `expired-action-code`, `invalid-action-code`, `user-disabled`, `session-expired`, etc.) + `isFirebaseErrorCode`.
4. **`src/data/firebase/FirebaseAuthService.test.ts`** (unit tests mocking `firebase/auth` & `firebaseApp` cleanly):
   - `sendPasswordReset` passes `actionCodeSettings` and converts `auth/user-not-found` into neutral `{ ok: true }`.
   - `verifyPasswordResetCode`, `confirmPasswordReset`, `reauthenticateWithPassword`, `changePassword`, and `deleteAccount` invoke the exact Firebase v13 modular functions.
   - `firebaseApp.ts` clears rejected singleton promises so a retry after transient failure succeeds.
5. **`src/data/memory/InMemoryAuthService.test.ts` & `src/data/local/MockAuthService.test.ts`**:
   - Test email register/sign-in, password reset request + code verification + reset confirmation (including code reuse rejection), password change, re-authentication failure/success, and account deletion.
6. **`src/features/auth/AuthProvider.test.tsx`**:
   - Verify `deleteAccount(password)` calls `reauthenticateWithPassword` **before** `onBeforeDeleteAccount`; when re-authentication fails, `onBeforeDeleteAccount` and `deleteAccount` on the service are **never** called!
   - Verify when `onBeforeDeleteAccount` fails, `authService.deleteAccount()` is **not** called.
7. **`src/features/auth/AuthDialog.test.tsx`, `ChangePasswordDialog.test.tsx`, `AccountActionPage.test.tsx`, `SettingsPage.test.tsx`** (unit + `axe`):
   - Zero Google Sign-In buttons anywhere.
   - Registration validates matching passwords, creates account, and offers quick switch to sign-in on `email-already-in-use`.
   - Password reset clears previous success banner on edit/resubmit and displays spam guidance.
   - `AccountActionPage` handles invalid link, expired code, valid code → new password save → success screen.
   - `ChangePasswordDialog` validates current/new/confirm password and updates password cleanly.
   - `DeleteAccountDialog` requires current password, keeps account + data intact on wrong password, deletes cleanly on correct password.
   - `AccountSection` shows `"Demo-modus (lokaal)"` when `isMock === true`, local-only notice when `disabled`.
   - Zero `axe` violations across all dialogs and `/account/actie`.
8. **`e2e/auth.spec.ts` & `e2e/sync.spec.ts`**:
   - Remove all Google Sign-In E2E steps; test full Email & Password journeys on mobile + desktop:
     - Register (with mismatch + short password validation) → reload persistence → sign out → sign in with email & password.
     - Request password reset → visit `/account/actie?mode=resetPassword&oobCode=...` → set new password → sign in with new password (old password rejected).
     - Change password inside Settings → sign out → sign in with changed password.
     - Delete account: wrong password fails without deleting account or progress → correct password deletes account and returns to guest state.
     - Zero `@axe-core/playwright` violations on `/instellingen`, `/account/actie`, `AuthDialog`, `ChangePasswordDialog`, and `DeleteAccountDialog` in both light and dark modes.

---

## 8. Acceptance Criteria (Run and Report)

1. **Zero Google Sign-In references** anywhere in `src/`, `e2e/`, `docs/firebase-setup.md`, and `README.md` (verified via grep).
2. **`pnpm check`** (typecheck, lint, format check, unit tests with ≥ 90% domain coverage, content validation) passes with zero errors or warnings.
3. **`pnpm build`** succeeds cleanly; `firebase` remains code-split out of the main Today entry chunk, and zero `firebase/analytics` or `GoogleAuthProvider` symbols exist in `dist/`.
4. **`pnpm e2e`** passes across all configured viewports/projects with zero `@axe-core/playwright` violations.
5. **Phase B manual setup checkpoint executed:** agent stopped after Phase A, provided clear Firebase Spark + `.env.local` + Cloudflare Pages setup instructions, and waited for human `"go"` before Phase C.
6. **Phase C live verification:** `pnpm validate:firebase` passes against `.env.local`, and human confirms live Spark Email & Password sign-up, sign-in, Dutch password-reset email + reset completion, password change, Firestore sync, and re-authenticated account deletion all work with zero billing enabled.

---

## 9. Final Report

Report all files created/updated, grep confirmation of zero Google auth references, bundle chunk breakdown (main chunk vs lazy Firebase chunk), domain coverage percentage, command outputs for `pnpm check`, `pnpm build`, `pnpm e2e`, and `pnpm validate:firebase`, and any deviation from this document with rationale.
