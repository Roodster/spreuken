import type { FirebaseApp } from 'firebase/app';
import type { Auth } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore/lite';

export interface FirebaseConfig {
  readonly apiKey: string;
  readonly authDomain: string;
  readonly projectId: string;
  readonly appId: string;
  readonly useEmulator: boolean;
}

const AUTH_EMULATOR_URL = 'http://127.0.0.1:9099';
const FIRESTORE_EMULATOR_HOST = '127.0.0.1';
const FIRESTORE_EMULATOR_PORT = 8080;

let appPromise: Promise<FirebaseApp> | null = null;
let authPromise: Promise<Auth> | null = null;
let firestorePromise: Promise<Firestore> | null = null;

/**
 * Lazily imports firebase/app and initializes (or reuses) the singleton FirebaseApp instance.
 */
export function getFirebaseApp(config: FirebaseConfig): Promise<FirebaseApp> {
  appPromise ??= (async (): Promise<FirebaseApp> => {
    const { getApp, getApps, initializeApp } = await import('firebase/app');
    if (getApps().length > 0) {
      return getApp();
    }
    return initializeApp({
      apiKey: config.apiKey,
      authDomain: config.authDomain,
      projectId: config.projectId,
      appId: config.appId,
    });
  })();

  return appPromise;
}

/**
 * Lazily imports firebase/auth and returns the singleton Auth instance, connecting the local
 * Auth Emulator once when configured.
 */
export function getFirebaseAuth(config: FirebaseConfig): Promise<Auth> {
  authPromise ??= (async (): Promise<Auth> => {
    const [app, { connectAuthEmulator, getAuth }] = await Promise.all([
      getFirebaseApp(config),
      import('firebase/auth'),
    ]);
    const auth = getAuth(app);
    if (config.useEmulator) {
      connectAuthEmulator(auth, AUTH_EMULATOR_URL, { disableWarnings: true });
    }
    return auth;
  })();

  return authPromise;
}

/**
 * Lazily imports firebase/firestore/lite and returns the singleton Firestore instance,
 * connecting the local Firestore Emulator once when configured.
 */
export function getFirebaseFirestore(config: FirebaseConfig): Promise<Firestore> {
  firestorePromise ??= (async (): Promise<Firestore> => {
    const [app, { connectFirestoreEmulator, getFirestore }] = await Promise.all([
      getFirebaseApp(config),
      import('firebase/firestore/lite'),
    ]);
    const db = getFirestore(app);
    if (config.useEmulator) {
      connectFirestoreEmulator(db, FIRESTORE_EMULATOR_HOST, FIRESTORE_EMULATOR_PORT);
    }
    return db;
  })();

  return firestorePromise;
}
