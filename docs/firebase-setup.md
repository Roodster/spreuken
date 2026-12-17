# Firebase Authentication & Cloud Firestore Setup Guide (Spark Free Tier)

This guide walks through setting up **Firebase Authentication (Email & Password only)** and **Cloud Firestore** for Spreuken in ~5 minutes using the **Spark (free) plan** — no credit card required, no backend server to maintain, and zero analytics or tracking.

Spreuken never stores passwords, hashes, sessions, or user credentials in its own backend or database: Firebase Authentication handles account creation, password hashing, session refresh, and password-reset email delivery externally.

## 1. Create a Firebase project on the Spark (free) plan

1. Open the [Firebase Console](https://console.firebase.google.com/) and click **Add project** (or **Create a project**).
2. Enter a project name (for example `spreuken`).
3. **Disable Analytics** when prompted (toggle **Enable Google Analytics for this project** **OFF**). Spreuken does not use analytics or tracking scripts.
4. Click **Create project**. Confirm the project stays on the **Spark plan (€0/month)** — do **not** add a billing account, do **not** upgrade to Blaze, and do **not** enable Identity Platform upgrades.

> The Spark plan includes Email & Password authentication for up to 50,000 Monthly Active Users (MAU) at no cost.

## 2. Register a Web App and copy config keys

1. On the Firebase project overview page, click the **Web (`</>`)** icon to register a new web app.
2. Enter an app nickname (for example `Spreuken Web`). Leave **Firebase Hosting** unchecked (Spreuken deploys as a static site on Cloudflare Pages).
3. Click **Register app**.
4. Copy the four public client identifiers from `firebaseConfig`:
   - `apiKey`
   - `authDomain`
   - `projectId`
   - `appId`

> **Security note:** Firebase web config keys are public client identifiers (not server secrets). Security is enforced by Firebase Auth authorized domains and Firestore Security Rules. Still, keep your personal project keys in `.env.local` (git-ignored) and never commit `.env.local`.

### Local development (`.env.local`)

Copy `.env.example` to `.env.local` and set:

```dotenv
VITE_BACKEND=firebase
VITE_FIREBASE_API_KEY=your-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_APP_ID=1:000000000000:web:xxxxxxxxxxxx
```

Verify your local config without exposing raw keys:

```bash
pnpm validate:firebase
```

### Cloudflare Pages deployment

1. Open **Cloudflare Pages → Settings → Environment variables** (Production, and Preview if desired).
2. Add all five variables: `VITE_BACKEND`, `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, and `VITE_FIREBASE_APP_ID`.
3. **Trigger a new deployment** after adding or changing any `VITE_*` variable — Vite embeds `VITE_*` values at build time, so existing deployments will not pick up newly added variables until rebuilt.

## 3. Enable Email/Password ONLY in Firebase Authentication

In the Firebase Console, open **Build → Authentication → Sign-in method** (click **Get started** if this is your first time):

1. Click **Email/Password**.
2. Toggle **Email/Password** **ON**.
3. Leave **Email link (passwordless sign-in)** **OFF**.
4. Click **Save**.

Keep **all other providers OFF** — including all third-party OAuth / social providers, Phone/SMS, Email link (passwordless), and Anonymous authentication.

## 4. Configure Authorized Domains

In **Build → Authentication → Settings → Authorized domains**:

1. Verify `localhost` is listed (for local development), and add `127.0.0.1` if you access the dev server by IP.
2. Click **Add domain** and add your Cloudflare Pages hostname (for example `spreuken.pages.dev`) and any custom domain you connect.

## 5. Configure the Dutch Password-Reset Email Template

1. Open **Build → Authentication → Templates → Password reset**.
2. Set **Template language** to **Dutch (Nederlands)**.
3. _(Recommended for native in-app reset)_ Click **Customize action URL** and set it to:
   ```text
   https://<your-production-domain>/account/actie
   ```
   Once deployed, password-reset emails open directly inside Spreuken's Dutch `/account/actie` reset page. For local testing (or if you keep Firebase's default hosted action page), Spreuken passes `actionCodeSettings.url` so users return smoothly to `/instellingen` after resetting their password.
4. Click **Save**.

## 6. Create Cloud Firestore on the Spark (free) plan & Publish Rules

Spreuken stores each signed-in user's progress and preferences in one compact document at `users/{uid}` using `firebase/firestore/lite`. The phrase library stays bundled inside the app.

1. In the Firebase Console, open **Build → Firestore Database** and click **Create database**.
2. Choose **Standard edition** on the **Spark (free) plan** (do **not** enable Blaze or add a billing account).
3. Pick an EU region closest to Dutch users (for example `eur3 (europe-west)` or `europe-west4 (Netherlands)`).
4. Start in **production mode** and click **Create**.
5. Open the **Rules** tab, paste the exact contents of [`firestore.rules`](../firestore.rules), and click **Publish**. _(Important: whenever `firestore.rules` changes — for example adding `settings.dailyTypes` or `settings.dailyRegions` validation — re-paste and re-publish the updated rules in Firebase Console so cloud sync stays permitted.)_
6. Check the **Usage** tab to confirm Spark free daily limits (50,000 reads/day, 20,000 writes/day, 20,000 deletes/day, 1 GiB storage) and zero Cloud Functions or paid add-ons.

## 7. Optional: Offline Local Testing with the Firebase Emulators

To test `FirebaseAuthService` and `FirestoreProgressRepository` locally without touching your live Firebase project:

1. Start the Firebase Auth and Firestore Emulators (`firebase emulators:start --only auth,firestore` — Auth on port `9099`, Firestore on port `8080`).
2. Add the following to `.env.local`:

```dotenv
VITE_BACKEND=firebase
VITE_FIREBASE_USE_EMULATOR=true
VITE_FIREBASE_API_KEY=demo-api-key
VITE_FIREBASE_AUTH_DOMAIN=demo-spreuken.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=demo-spreuken
VITE_FIREBASE_APP_ID=1:000000:web:demo
```

## 8. Troubleshooting

| Symptom                                                                                   | Likely cause                                                                                                         | Fix                                                                                                                                                             |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Settings shows _"Inloggen staat uit in de lokale modus"_                                  | `.env.local` is missing, `VITE_BACKEND` is still `local`, or Cloudflare Pages was not rebuilt after setting env vars | Set `VITE_BACKEND=firebase` + the four `VITE_FIREBASE_*` keys, run `pnpm validate:firebase`, and restart `pnpm dev` / trigger a new Cloudflare Pages deployment |
| Error _"Inloggen met e-mail en wachtwoord staat nog niet aan…"_ (`operation-not-allowed`) | Email/Password provider is still disabled in Firebase Auth                                                           | Enable **Email/Password** in **Build → Authentication → Sign-in method** and click **Save**                                                                     |
| Error _"Dit domein heeft nog geen toestemming…"_ (`unauthorized-domain`)                  | Current hostname is missing from Authorized domains                                                                  | Add `localhost`, `127.0.0.1`, `<project>.pages.dev`, and any custom domain under **Authentication → Settings → Authorized domains**                             |
| Error _"De accountconfiguratie is onvolledig of ongeldig…"_ (`configuration-error`)       | Typo in `VITE_FIREBASE_API_KEY`, `AUTH_DOMAIN`, `PROJECT_ID`, or `APP_ID`                                            | Re-copy values from Firebase Project Settings → Your apps (Web) and verify with `pnpm validate:firebase`                                                        |
| Password-reset email does not arrive                                                      | Email landed in Spam/Junk, address was never registered, or wrong project config                                     | Check Spam/Junk; verify the account exists in **Authentication → Users**; verify template language is Dutch                                                     |
| Password-reset email arrives in English                                                   | Firebase Console template language is still English                                                                  | Set **Authentication → Templates → Password reset → Template language** to **Dutch (Nederlands)** and save                                                      |
| Sync fails (`permission-denied` in console)                                               | Cloud Firestore database was not created or `firestore.rules` were not published                                     | Create the Firestore database in **production mode** and publish the exact rules from [`firestore.rules`](../firestore.rules)                                   |
