import type { Env } from '@/config/env';
import type { FirebaseConfig } from '@/data/firebase/firebaseApp';
import { FirebaseAuthService } from '@/data/firebase/FirebaseAuthService';
import { FirestoreProgressRepository } from '@/data/firebase/FirestoreProgressRepository';
import { DisabledAuthService } from '@/data/local/DisabledAuthService';
import { LocalProgressRepository } from '@/data/local/LocalProgressRepository';
import { MockAuthService } from '@/data/local/MockAuthService';
import { MockRemoteProgressRepository } from '@/data/local/MockRemoteProgressRepository';
import type { AuthService, ProgressRepository, RemoteProgressRepository } from '@/data/ports';
import type { Clock } from '@/domain/date';

export interface Services {
  readonly clock: Clock;
  readonly createProgressRepository: () => ProgressRepository;
  readonly createAuthService: () => AuthService;
  readonly createRemoteProgressRepository: () => RemoteProgressRepository | null;
}

function extractFirebaseConfig(env: Env): FirebaseConfig {
  const apiKey = env.VITE_FIREBASE_API_KEY?.trim();
  const authDomain = env.VITE_FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = env.VITE_FIREBASE_PROJECT_ID?.trim();
  const appId = env.VITE_FIREBASE_APP_ID?.trim();

  if (!apiKey || !authDomain || !projectId || !appId) {
    throw new Error('Missing Firebase configuration values when VITE_BACKEND=firebase.');
  }

  return {
    apiKey,
    authDomain,
    projectId,
    appId,
    useEmulator: env.VITE_FIREBASE_USE_EMULATOR === 'true',
  };
}

/**
 * Composition-root service factory selecting concrete adapters from validated env.
 */
export function createServices(env: Env): Services {
  switch (env.VITE_BACKEND) {
    case 'local': {
      const authDisabled = env.VITE_AUTH_MODE === 'disabled';
      return {
        clock: () => new Date(),
        createProgressRepository: () => new LocalProgressRepository(),
        createAuthService: () => (authDisabled ? new DisabledAuthService() : new MockAuthService()),
        createRemoteProgressRepository: () =>
          authDisabled ? null : new MockRemoteProgressRepository(),
      };
    }
    case 'firebase': {
      const firebaseConfig = extractFirebaseConfig(env);
      return {
        clock: () => new Date(),
        createProgressRepository: () => new LocalProgressRepository(),
        createAuthService: () => new FirebaseAuthService(firebaseConfig),
        createRemoteProgressRepository: () => new FirestoreProgressRepository(firebaseConfig),
      };
    }
  }
}
