import { describe, expect, it } from 'vitest';
import {
  AUTH_PROVIDERS,
  MIN_PASSWORD_LENGTH,
  getUserLabel,
  isValidEmailFormat,
  normalizeEmail,
  validateEmailInput,
  validateRegisterInput,
  validateSignInInput,
  type AuthUser,
} from './auth';

describe('domain/auth', () => {
  it('exposes the supported auth providers and minimum password length', () => {
    expect(AUTH_PROVIDERS).toEqual(['google', 'password']);
    expect(MIN_PASSWORD_LENGTH).toBe(8);
  });

  describe('normalizeEmail', () => {
    it('trims surrounding whitespace and lowercases the address', () => {
      expect(normalizeEmail('  Naam.Achternaam@Voorbeeld.NL \t')).toBe(
        'naam.achternaam@voorbeeld.nl',
      );
      expect(normalizeEmail('   ')).toBe('');
    });
  });

  describe('isValidEmailFormat', () => {
    it('accepts pragmatic valid email addresses', () => {
      expect(isValidEmailFormat('jan@voorbeeld.nl')).toBe(true);
      expect(isValidEmailFormat('jan+spreuken@sub.voorbeeld.co.uk')).toBe(true);
    });

    it('rejects malformed email addresses and whitespace', () => {
      expect(isValidEmailFormat('')).toBe(false);
      expect(isValidEmailFormat('jan')).toBe(false);
      expect(isValidEmailFormat('jan@')).toBe(false);
      expect(isValidEmailFormat('@voorbeeld.nl')).toBe(false);
      expect(isValidEmailFormat('jan@voorbeeld')).toBe(false);
      expect(isValidEmailFormat('jan jansen@voorbeeld.nl')).toBe(false);
      expect(isValidEmailFormat(' jan@voorbeeld.nl ')).toBe(false);
    });
  });

  describe('validateEmailInput', () => {
    it('returns required for empty or whitespace-only values', () => {
      expect(validateEmailInput('')).toBe('required');
      expect(validateEmailInput('   ')).toBe('required');
    });

    it('returns invalid for malformed addresses', () => {
      expect(validateEmailInput('geen-email')).toBe('invalid');
    });

    it('returns undefined for valid addresses even with surrounding spaces', () => {
      expect(validateEmailInput('  jan@voorbeeld.nl  ')).toBeUndefined();
    });
  });

  describe('validateSignInInput', () => {
    it('reports both required errors when empty', () => {
      expect(validateSignInInput('', '')).toEqual({
        emailError: 'required',
        passwordError: 'required',
      });
    });

    it('reports invalid email when malformed', () => {
      expect(validateSignInInput('fout@adres', 'geheim')).toEqual({
        emailError: 'invalid',
      });
    });

    it('accepts valid email and non-empty password regardless of length', () => {
      expect(validateSignInInput('  Jan@Voorbeeld.nl ', '1234')).toEqual({});
    });
  });

  describe('validateRegisterInput', () => {
    it('reports required errors for empty fields', () => {
      expect(validateRegisterInput('   ', '')).toEqual({
        emailError: 'required',
        passwordError: 'required',
      });
    });

    it('reports too-short when password has fewer than MIN_PASSWORD_LENGTH characters', () => {
      expect(validateRegisterInput('jan@voorbeeld.nl', '1234567')).toEqual({
        passwordError: 'too-short',
      });
    });

    it('accepts a valid email and password of at least MIN_PASSWORD_LENGTH characters', () => {
      expect(validateRegisterInput('jan@voorbeeld.nl', '12345678')).toEqual({});
    });

    it('reports both invalid email and too-short password simultaneously', () => {
      expect(validateRegisterInput('ongeldig', 'kort')).toEqual({
        emailError: 'invalid',
        passwordError: 'too-short',
      });
    });
  });

  describe('getUserLabel', () => {
    it('prefers trimmed displayName when non-empty', () => {
      const user: AuthUser = {
        uid: 'u1',
        email: 'jan@voorbeeld.nl',
        displayName: '  Jan Jansen  ',
        providerId: 'google',
      };
      expect(getUserLabel(user)).toBe('Jan Jansen');
    });

    it('falls back to email when displayName is null or whitespace-only', () => {
      const userNullName: AuthUser = {
        uid: 'u2',
        email: 'jan@voorbeeld.nl',
        displayName: null,
        providerId: 'password',
      };
      const userBlankName: AuthUser = {
        uid: 'u3',
        email: '  sanne@voorbeeld.nl ',
        displayName: '   ',
        providerId: 'password',
      };
      expect(getUserLabel(userNullName)).toBe('jan@voorbeeld.nl');
      expect(getUserLabel(userBlankName)).toBe('sanne@voorbeeld.nl');
    });

    it('falls back to Account when neither displayName nor email is present', () => {
      const user: AuthUser = {
        uid: 'u4',
        email: null,
        displayName: null,
        providerId: 'google',
      };
      expect(getUserLabel(user)).toBe('Account');
    });
  });
});
