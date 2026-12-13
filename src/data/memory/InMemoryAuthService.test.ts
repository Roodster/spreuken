import { describe, expect, it, vi } from 'vitest';
import type { AuthUser } from '@/domain/auth';
import { InMemoryAuthService } from './InMemoryAuthService';

describe('InMemoryAuthService', () => {
  it('notifies subscribers immediately and stops after unsubscribe', async () => {
    const service = new InMemoryAuthService();
    const listener = vi.fn();

    const unsubscribe = service.subscribe(listener);
    expect(listener).toHaveBeenCalledWith(null);

    const signInResult = await service.signInWithGoogle();
    expect(signInResult.ok).toBe(true);
    expect(listener).toHaveBeenCalledTimes(2);
    expect(service.getCurrentUser()?.providerId).toBe('google');

    unsubscribe();
    await service.signOut();
    expect(listener).toHaveBeenCalledTimes(2);
    expect(service.getCurrentUser()).toBeNull();
  });

  it('supports email registration, duplicate rejection, sign-out, sign-in, and deletion', async () => {
    const service = new InMemoryAuthService();

    const reg = await service.registerWithEmail('  Sanne@Voorbeeld.NL ', 'geheim123');
    expect(reg).toEqual({
      ok: true,
      value: {
        uid: 'mem-email-1',
        email: 'sanne@voorbeeld.nl',
        displayName: null,
        providerId: 'password',
      },
    });

    const duplicate = await service.registerWithEmail('sanne@voorbeeld.nl', 'anderwachtwoord');
    expect(duplicate).toEqual({ ok: false, code: 'email-already-in-use' });

    const out = await service.signOut();
    expect(out).toEqual({ ok: true, value: undefined });
    expect(service.getCurrentUser()).toBeNull();

    const badPass = await service.signInWithEmail('sanne@voorbeeld.nl', 'foutwachtwoord');
    expect(badPass).toEqual({ ok: false, code: 'invalid-credentials' });

    const goodLogin = await service.signInWithEmail('sanne@voorbeeld.nl', 'geheim123');
    expect(goodLogin.ok).toBe(true);
    expect(service.getCurrentUser()?.email).toBe('sanne@voorbeeld.nl');

    const del = await service.deleteAccount();
    expect(del).toEqual({ ok: true, value: undefined });
    expect(service.getCurrentUser()).toBeNull();

    const afterDelete = await service.signInWithEmail('sanne@voorbeeld.nl', 'geheim123');
    expect(afterDelete).toEqual({ ok: false, code: 'invalid-credentials' });
  });

  it('supports password reset and records calls', async () => {
    const service = new InMemoryAuthService();

    expect(await service.sendPasswordReset('ongeldig')).toEqual({
      ok: false,
      code: 'invalid-email',
    });
    expect(await service.sendPasswordReset('jan@voorbeeld.nl')).toEqual({
      ok: true,
      value: undefined,
    });
    expect(service.calls).toEqual([
      'sendPasswordReset:ongeldig',
      'sendPasswordReset:jan@voorbeeld.nl',
    ]);
  });

  it('injects a one-shot error with failNextWith and recovers afterwards', async () => {
    const initialUser: AuthUser = {
      uid: 'u1',
      email: 'a@b.nl',
      displayName: 'A',
      providerId: 'google',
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
