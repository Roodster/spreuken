import { describe, expect, it, vi } from 'vitest';
import type { AuthUser } from '@/domain/auth';
import { InMemoryAuthService } from './InMemoryAuthService';

describe('InMemoryAuthService', () => {
  it('notifies subscribers immediately and stops after unsubscribe', async () => {
    const service = new InMemoryAuthService();
    const listener = vi.fn();

    const unsubscribe = service.subscribe(listener);
    expect(listener).toHaveBeenCalledWith(null);

    const signInResult = await service.registerWithEmail('jan@voorbeeld.nl', 'geheim123');
    expect(signInResult.ok).toBe(true);
    expect(listener).toHaveBeenCalledTimes(2);
    expect(service.getCurrentUser()?.email).toBe('jan@voorbeeld.nl');

    unsubscribe();
    await service.signOut();
    expect(listener).toHaveBeenCalledTimes(2);
    expect(service.getCurrentUser()).toBeNull();
  });

  it('supports email registration, duplicate rejection, sign-out, sign-in, password change, and deletion', async () => {
    const service = new InMemoryAuthService();
    expect(service.isEnabled).toBe(true);
    expect(service.isMock).toBe(false);

    const reg = await service.registerWithEmail('  Sanne@Voorbeeld.NL ', 'geheim123');
    expect(reg).toEqual({
      ok: true,
      value: {
        uid: 'mem-email-1',
        email: 'sanne@voorbeeld.nl',
        displayName: null,
      },
    });

    const duplicate = await service.registerWithEmail('sanne@voorbeeld.nl', 'anderwachtwoord');
    expect(duplicate).toEqual({ ok: false, code: 'email-already-in-use' });

    expect(await service.reauthenticateWithPassword('fout')).toEqual({
      ok: false,
      code: 'invalid-credentials',
    });
    expect(await service.changePassword('geheim123', 'nieuwwachtwoord')).toEqual({
      ok: true,
      value: undefined,
    });

    const out = await service.signOut();
    expect(out).toEqual({ ok: true, value: undefined });
    expect(service.getCurrentUser()).toBeNull();

    const badPass = await service.signInWithEmail('sanne@voorbeeld.nl', 'geheim123');
    expect(badPass).toEqual({ ok: false, code: 'invalid-credentials' });

    const goodLogin = await service.signInWithEmail('sanne@voorbeeld.nl', 'nieuwwachtwoord');
    expect(goodLogin.ok).toBe(true);
    expect(service.getCurrentUser()?.email).toBe('sanne@voorbeeld.nl');

    const del = await service.deleteAccount();
    expect(del).toEqual({ ok: true, value: undefined });
    expect(service.getCurrentUser()).toBeNull();

    const afterDelete = await service.signInWithEmail('sanne@voorbeeld.nl', 'nieuwwachtwoord');
    expect(afterDelete).toEqual({ ok: false, code: 'invalid-credentials' });
  });

  it('supports password reset request, code verification, confirmation, and code reuse rejection', async () => {
    const service = new InMemoryAuthService();
    await service.registerWithEmail('jan@voorbeeld.nl', 'oudwachtwoord');
    await service.signOut();

    expect(await service.sendPasswordReset('ongeldig')).toEqual({
      ok: false,
      code: 'invalid-email',
    });
    expect(await service.sendPasswordReset('jan@voorbeeld.nl')).toEqual({
      ok: true,
      value: undefined,
    });

    const code = 'mem-reset-jan@voorbeeld.nl';
    expect(await service.verifyPasswordResetCode(code)).toEqual({
      ok: true,
      value: 'jan@voorbeeld.nl',
    });
    expect(await service.confirmPasswordReset(code, 'nieuwwachtwoord')).toEqual({
      ok: true,
      value: undefined,
    });
    expect(await service.verifyPasswordResetCode(code)).toEqual({
      ok: false,
      code: 'invalid-action-code',
    });

    expect((await service.signInWithEmail('jan@voorbeeld.nl', 'nieuwwachtwoord')).ok).toBe(true);
    expect(service.calls).toContain('sendPasswordReset:jan@voorbeeld.nl');
  });

  it('injects a one-shot error with failNextWith and recovers afterwards', async () => {
    const initialUser: AuthUser = {
      uid: 'u1',
      email: 'a@b.nl',
      displayName: 'A',
    };
    const service = new InMemoryAuthService({ initialUser });

    service.failNextWith('requires-recent-login');
    expect(await service.deleteAccount()).toEqual({
      ok: false,
      code: 'requires-recent-login',
    });
    expect(service.getCurrentUser()).toEqual(initialUser);

    expect(await service.deleteAccount()).toEqual({ ok: true, value: undefined });
    expect(service.getCurrentUser()).toBeNull();
  });

  it('supports deferred initial emit for loading-state testing', () => {
    const service = new InMemoryAuthService({ deferInitialEmit: true });
    const listener = vi.fn();

    service.subscribe(listener);
    expect(listener).not.toHaveBeenCalled();

    service.emit(null);
    expect(listener).toHaveBeenCalledWith(null);
  });
});
