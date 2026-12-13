import type { Env } from '@/config/env';
import type { FirebaseConfig } from '@/data/firebase/firebaseApp';
import { FirebaseAuthService } from '@/data/firebase/FirebaseAuthService';
import { DisabledAuthService } from '@/data/local/DisabledAuthService';
import { LocalProgressRepository } from '@/data/local/LocalProgressRepository';
import { MockAuthService } from '@/data/local/MockAuthService';
import type { AuthService, ProgressRepository } from '@/data/ports';
import type { Clock } from '@/domain/date';

export interface Services {
  readonly clock: Clock;
  readonly createProgressRepository: () => ProgressRepository;
  readonly createAuthService: () => AuthService;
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
    case 'local':
      return {
        clock: () => new Date(),
        createProgressRepository: () => new LocalProgressRepository(),
        createAuthService: () =>
          env.VITE_AUTH_MODE === 'mock' ? new MockAuthService() : new DisabledAuthService(),
      };
    case 'firebase': {
      const firebaseConfig = extractFirebaseConfig(env);
      return {
        clock: () => new Date(),
        // LocalProgressRepository stays active until R06 introduces SyncedProgressRepository.
        createProgressRepository: () => new LocalProgressRepository(),
        createAuthService: () => new FirebaseAuthService(firebaseConfig),
      };
    }
  }
}
