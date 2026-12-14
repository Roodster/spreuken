import { describe, expect, it } from 'vitest';
import { parseEnv } from '@/config/env';
import { FirebaseAuthService } from '@/data/firebase/FirebaseAuthService';
import { FirestoreProgressRepository } from '@/data/firebase/FirestoreProgressRepository';
import { DisabledAuthService } from '@/data/local/DisabledAuthService';
import { MockAuthService } from '@/data/local/MockAuthService';
import { MockRemoteProgressRepository } from '@/data/local/MockRemoteProgressRepository';
import { createServices } from './services';

describe('createServices', () => {
  it('uses DisabledAuthService and local-only storage by default in local mode', () => {
    const services = createServices(parseEnv({ VITE_BACKEND: 'local' }));
    const authService = services.createAuthService();
    const remoteRepo = services.createRemoteProgressRepository();

    expect(authService).toBeInstanceOf(DisabledAuthService);
    expect(authService.isEnabled).toBe(false);
    expect(authService.isMock).toBe(false);
    expect(remoteRepo).toBeNull();
  });

  it('enables MockAuthService and simulated cloud sync only when VITE_AUTH_MODE=mock', () => {
    const services = createServices(
      parseEnv({ VITE_BACKEND: 'local', VITE_AUTH_MODE: 'mock' }, 'e2e'),
    );
    const authService = services.createAuthService();
    const remoteRepo = services.createRemoteProgressRepository();

    expect(authService).toBeInstanceOf(MockAuthService);
    expect(authService.isEnabled).toBe(true);
    expect(authService.isMock).toBe(true);
    expect(remoteRepo).toBeInstanceOf(MockRemoteProgressRepository);
  });

  it('disables auth and remote sync in local mode when VITE_AUTH_MODE=disabled', () => {
    const services = createServices(
      parseEnv({ VITE_BACKEND: 'local', VITE_AUTH_MODE: 'disabled' }),
    );
    const authService = services.createAuthService();
    const remoteRepo = services.createRemoteProgressRepository();

    expect(authService).toBeInstanceOf(DisabledAuthService);
    expect(authService.isEnabled).toBe(false);
    expect(remoteRepo).toBeNull();
  });

  it('wires Firebase Auth and Firestore Lite repositories when VITE_BACKEND=firebase', () => {
    const services = createServices(
      parseEnv({
        VITE_BACKEND: 'firebase',
        VITE_FIREBASE_API_KEY: 'test-key',
        VITE_FIREBASE_AUTH_DOMAIN: 'test.firebaseapp.com',
        VITE_FIREBASE_PROJECT_ID: 'test-project',
        VITE_FIREBASE_APP_ID: '1:123:web:abc',
      }),
    );

    expect(services.createAuthService()).toBeInstanceOf(FirebaseAuthService);
    expect(services.createRemoteProgressRepository()).toBeInstanceOf(FirestoreProgressRepository);
  });
});
