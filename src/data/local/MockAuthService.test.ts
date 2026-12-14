import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MOCK_AUTH_STORAGE_KEY,
  MOCK_RESETS_STORAGE_KEY,
  MockAuthService,
  createMockResetCode,
} from './MockAuthService';

describe('MockAuthService', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('registers, signs in, persists across instances, and reports isMock=true', async () => {
    const service = new MockAuthService();
    expect(service.isEnabled).toBe(true);
    expect(service.isMock).toBe(true);

    const listener = vi.fn();
    const unsub = service.subscribe(listener);
    expect(listener).toHaveBeenCalledWith(null);

    const reg = await service.registerWithEmail('  Sanne@Voorbeeld.NL ', 'geheim123');
    expect(reg).toEqual({
      ok: true,
      value: {
        uid: 'mock-email-sanne@voorbeeld.nl',
        email: 'sanne@voorbeeld.nl',
        displayName: null,
      },
    });
    expect(window.sessionStorage.getItem(MOCK_AUTH_STORAGE_KEY)).toContain('sanne@voorbeeld.nl');

    const restored = new MockAuthService();
    expect(restored.getCurrentUser()?.email).toBe('sanne@voorbeeld.nl');

    await restored.signOut();
    expect(restored.getCurrentUser()).toBeNull();
    unsub();
  });

  it('handles password reset request, verification, confirmation, and single-use code consumption', async () => {
    const service = new MockAuthService();
    await service.registerWithEmail('jan@voorbeeld.nl', 'oudwachtwoord');
    await service.signOut();

    // Unknown email returns neutral ok:true without recording a valid code
    expect(await service.sendPasswordReset('onbekend@voorbeeld.nl')).toEqual({
      ok: true,
      value: undefined,
    });
    expect(
      await service.verifyPasswordResetCode(createMockResetCode('onbekend@voorbeeld.nl')),
    ).toEqual({
      ok: false,
      code: 'invalid-action-code',
    });

    // Known email records deterministic code in sessionStorage
    expect(await service.sendPasswordReset('jan@voorbeeld.nl')).toEqual({
      ok: true,
      value: undefined,
    });
    const code = createMockResetCode('jan@voorbeeld.nl');
    expect(window.sessionStorage.getItem(MOCK_RESETS_STORAGE_KEY)).toContain(code);

    expect(await service.verifyPasswordResetCode(code)).toEqual({
      ok: true,
      value: 'jan@voorbeeld.nl',
    });
    expect(await service.verifyPasswordResetCode('expired-test')).toEqual({
      ok: false,
      code: 'expired-action-code',
    });

    expect(await service.confirmPasswordReset(code, 'nieuwwachtwoord')).toEqual({
      ok: true,
      value: undefined,
    });

    // Reusing the code fails
    expect(await service.verifyPasswordResetCode(code)).toEqual({
      ok: false,
      code: 'invalid-action-code',
    });

    // Old password rejected, new password accepted
    expect(await service.signInWithEmail('jan@voorbeeld.nl', 'oudwachtwoord')).toEqual({
      ok: false,
      code: 'invalid-credentials',
    });
    const signedIn = await service.signInWithEmail('jan@voorbeeld.nl', 'nieuwwachtwoord');
    expect(signedIn.ok).toBe(true);
  });

  it('supports reauthentication, password change, and account deletion', async () => {
    const service = new MockAuthService();
    await service.registerWithEmail('lot@voorbeeld.nl', 'geheim123');

    expect(await service.reauthenticateWithPassword('verkeerd')).toEqual({
      ok: false,
      code: 'invalid-credentials',
    });
    expect(await service.reauthenticateWithPassword('geheim123')).toEqual({
      ok: true,
      value: undefined,
    });

    expect(await service.changePassword('verkeerd', 'nieuw1234')).toEqual({
      ok: false,
      code: 'invalid-credentials',
    });
    expect(await service.changePassword('geheim123', 'kort')).toEqual({
      ok: false,
      code: 'weak-password',
    });
    expect(await service.changePassword('geheim123', 'nieuw1234')).toEqual({
      ok: true,
      value: undefined,
    });

    await service.signOut();
    expect((await service.signInWithEmail('lot@voorbeeld.nl', 'nieuw1234')).ok).toBe(true);

    expect(await service.deleteAccount()).toEqual({ ok: true, value: undefined });
    expect(service.getCurrentUser()).toBeNull();
    expect(await service.signInWithEmail('lot@voorbeeld.nl', 'nieuw1234')).toEqual({
      ok: false,
      code: 'invalid-credentials',
    });
  });
});
