# Firebase Authentication Setup Guide (Spark Free Tier)

This guide walks through setting up **Firebase Authentication** for Spreuken in ~5 minutes using the **Spark (free) plan** — no credit card required, no backend server to maintain, and zero analytics or tracking.

## 1. Create a Firebase project on the Spark (free) plan

1. Open the [Firebase Console](https://console.firebase.google.com/) and click **Add project** (or **Create a project**).
2. Enter a project name (for example `spreuken`).
3. **Disable Google Analytics** when prompted (toggle **Enable Google Analytics for this project** **OFF**). Spreuken does not use analytics or tracking scripts.
4. Click **Create project**. Keep the project on the default **Spark plan (€0/month)** — do **not** upgrade to Blaze, do **not** enable Identity Platform upgrades, and do **not** add a billing account.

> The Spark plan includes Google Sign-In and Email & Password authentication for up to 50,000 Monthly Active Users (MAU) at no cost.

## 2. Register a Web App and copy config keys

1. On the Firebase project overview page, click the **Web (`</>`)** icon to register a new web app.
2. Enter an app nickname (for example `Spreuken Web`). Leave **Firebase Hosting** unchecked (Spreuken deploys as a static site on Cloudflare Pages).
3. Click **Register app**.
4. Copy the four public client identifiers from `firebaseConfig`:
   - `apiKey`
   - `authDomain`
   - `projectId`
   - `appId`

> **Security note:** Firebase web config keys are public client identifiers (not server secrets). Security is enforced by Firebase Auth authorized domains and Firestore Security Rules (R06). Still, keep your personal project keys in `.env.local` (which is git-ignored) and never commit `.env.local`.

### Local development (`.env.local`)

Copy `.env.example` to `.env.local` and set:

```dotenv
VITE_BACKEND=firebase
VITE_FIREBASE_API_KEY=your-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_APP_ID=1:000000000000:web:xxxxxxxxxxxx
```

### Cloudflare Pages deployment

In Cloudflare Pages → **Settings → Environment variables**, add the same five variables (`VITE_BACKEND` and the four `VITE_FIREBASE_*` keys) for Production (and Preview if desired), then trigger a new build.

## 3. Enable Sign-in Methods

In the Firebase Console, open **Build → Authentication → Sign-in method** (click **Get started** if this is your first time):

1. **Google**
   - Click **Google**, toggle **Enable** on, select a **Project support email**, and click **Save**.
2. **Email/Password**
   - Click **Email/Password**.
   - Toggle **Email/Password** **ON**.
   - Leave **Email link (passwordless sign-in)** **OFF**.
   - Click **Save**.

Do **not** enable Phone/SMS authentication or Anonymous sign-in.

## 4. Verify Authorized Domains

In **Authentication → Settings → Authorized domains**:

1. Verify `localhost` is listed (for local development).
2. Click **Add domain** and add your Cloudflare Pages hostname (for example `spreuken.pages.dev` and any custom domain you connect).

## 5. Optional: Offline Local Testing with the Firebase Auth Emulator

If you want to test the real `FirebaseAuthService` adapter locally without touching your live Firebase project:

1. Start the Firebase Auth Emulator on port `9099` (`firebase emulators:start --only auth`).
2. Add the following to `.env.local` (you can use placeholder values for the `VITE_FIREBASE_*` keys with a `demo-*` project ID):

```dotenv
VITE_BACKEND=firebase
VITE_FIREBASE_USE_EMULATOR=true
VITE_FIREBASE_API_KEY=demo-api-key
VITE_FIREBASE_AUTH_DOMAIN=demo-spreuken.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=demo-spreuken
VITE_FIREBASE_APP_ID=1:000000:web:demo
```

When `VITE_FIREBASE_USE_EMULATOR=true`, Spreuken connects Firebase Auth directly to `http://127.0.0.1:9099`.
