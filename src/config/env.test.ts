import { describe, expect, it } from 'vitest';
import { parseEnv } from '@/config/env';

describe('parseEnv', () => {
  it('defaults VITE_BACKEND to local when omitted', () => {
    const parsed = parseEnv({});

    expect(parsed.VITE_BACKEND).toBe('local');
    expect(Object.isFrozen(parsed)).toBe(true);
  });

  it('accepts firebase as VITE_BACKEND', () => {
    const parsed = parseEnv({ VITE_BACKEND: 'firebase' });

    expect(parsed.VITE_BACKEND).toBe('firebase');
  });

  it('throws a clear error on invalid VITE_BACKEND', () => {
    expect(() => parseEnv({ VITE_BACKEND: 'invalid' })).toThrow(
      /Invalid environment configuration.*VITE_BACKEND/,
    );
  });
});
