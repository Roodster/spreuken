import { describe, expect, it } from 'vitest';
import { parseEnv } from '@/config/env';

const VALID_FIREBASE_ENV = {
  VITE_BACKEND: 'firebase',
  VITE_FIREBASE_API_KEY: 'test-api-key',
  VITE_FIREBASE_AUTH_DOMAIN: 'spreuken-test.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'spreuken-test',
  VITE_FIREBASE_APP_ID: '1:123456:web:abcdef',
} as const;

describe('parseEnv', () => {
  it('defaults VITE_BACKEND to local, VITE_AUTH_MODE to auto, and emulator to false when omitted', () => {
    const parsed = parseEnv({});

    expect(parsed.VITE_BACKEND).toBe('local');
    expect(parsed.VITE_AUTH_MODE).toBe('auto');
    expect(parsed.VITE_FIREBASE_USE_EMULATOR).toBe('false');
    expect(Object.isFrozen(parsed)).toBe(true);
  });

  it('allows VITE_AUTH_MODE=mock in development and e2e modes when VITE_BACKEND=local', () => {
    const devParsed = parseEnv({ VITE_BACKEND: 'local', VITE_AUTH_MODE: 'mock' }, 'development');
    expect(devParsed.VITE_BACKEND).toBe('local');
    expect(devParsed.VITE_AUTH_MODE).toBe('mock');

    const e2eParsed = parseEnv({ VITE_BACKEND: 'local', VITE_AUTH_MODE: 'mock' }, 'e2e');
    expect(e2eParsed.VITE_BACKEND).toBe('local');
    expect(e2eParsed.VITE_AUTH_MODE).toBe('mock');

    const disabledParsed = parseEnv(
      { VITE_BACKEND: 'local', VITE_AUTH_MODE: 'disabled' },
      'production',
    );
    expect(disabledParsed.VITE_BACKEND).toBe('local');
    expect(disabledParsed.VITE_AUTH_MODE).toBe('disabled');
  });

  it('rejects VITE_AUTH_MODE=mock in production mode', () => {
    expect(() => parseEnv({ VITE_BACKEND: 'local', VITE_AUTH_MODE: 'mock' }, 'production')).toThrow(
      /VITE_AUTH_MODE.*production/,
    );
  });

  it('accepts firebase backend when all four required Firebase config keys are present', () => {
    const parsed = parseEnv({
      ...VALID_FIREBASE_ENV,
      VITE_FIREBASE_USE_EMULATOR: 'true',
    });

    expect(parsed.VITE_BACKEND).toBe('firebase');
    expect(parsed.VITE_AUTH_MODE).toBe('auto');
    expect(parsed.VITE_FIREBASE_API_KEY).toBe('test-api-key');
    expect(parsed.VITE_FIREBASE_AUTH_DOMAIN).toBe('spreuken-test.firebaseapp.com');
    expect(parsed.VITE_FIREBASE_PROJECT_ID).toBe('spreuken-test');
    expect(parsed.VITE_FIREBASE_APP_ID).toBe('1:123456:web:abcdef');
    expect(parsed.VITE_FIREBASE_USE_EMULATOR).toBe('true');
  });

  it('throws a descriptive error listing every missing Firebase key when VITE_BACKEND=firebase', () => {
    expect(() => parseEnv({ VITE_BACKEND: 'firebase' })).toThrow(
      /VITE_FIREBASE_API_KEY.*VITE_FIREBASE_AUTH_DOMAIN.*VITE_FIREBASE_PROJECT_ID.*VITE_FIREBASE_APP_ID/,
    );
  });

  it('rejects whitespace-only Firebase config keys when VITE_BACKEND=firebase', () => {
    expect(() =>
      parseEnv({
        ...VALID_FIREBASE_ENV,
        VITE_FIREBASE_PROJECT_ID: '   ',
      }),
    ).toThrow(/VITE_FIREBASE_PROJECT_ID/);
  });

  it('rejects VITE_AUTH_MODE=mock when VITE_BACKEND=firebase', () => {
    expect(() =>
      parseEnv({
        ...VALID_FIREBASE_ENV,
        VITE_AUTH_MODE: 'mock',
      }),
    ).toThrow(/VITE_AUTH_MODE/);
  });

  it('throws a clear error on invalid VITE_BACKEND', () => {
    expect(() => parseEnv({ VITE_BACKEND: 'invalid' })).toThrow(
      /Invalid environment configuration.*VITE_BACKEND/,
    );
  });
});
