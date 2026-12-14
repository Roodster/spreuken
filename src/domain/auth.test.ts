import { describe, expect, it } from 'vitest';
import {
  MIN_PASSWORD_LENGTH,
  getUserLabel,
  isValidEmailFormat,
  normalizeEmail,
  parseAccountActionParams,
  validateChangePasswordInput,
  validateConfirmPassword,
  validateEmailInput,
  validateNewPasswordInput,
  validateRegisterInput,
  validateSignInInput,
  type AuthUser,
} from './auth';

describe('domain/auth', () => {
  it('exposes the minimum password length constant', () => {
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

  describe('validateConfirmPassword', () => {
    it('returns required when confirmation is empty', () => {
      expect(validateConfirmPassword('geheim123', '')).toBe('required');
    });

    it('returns mismatch when confirmation differs from password', () => {
      expect(validateConfirmPassword('geheim123', 'geheim124')).toBe('mismatch');
    });

    it('returns undefined when confirmation matches password', () => {
      expect(validateConfirmPassword('geheim123', 'geheim123')).toBeUndefined();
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
      expect(validateRegisterInput('   ', '', '')).toEqual({
        emailError: 'required',
        passwordError: 'required',
        confirmPasswordError: 'required',
      });
    });

    it('reports too-short when password has fewer than MIN_PASSWORD_LENGTH characters', () => {
      expect(validateRegisterInput('jan@voorbeeld.nl', '1234567', '1234567')).toEqual({
        passwordError: 'too-short',
      });
    });

    it('reports mismatch when confirmPassword does not match password', () => {
      expect(validateRegisterInput('jan@voorbeeld.nl', '12345678', '12345679')).toEqual({
        confirmPasswordError: 'mismatch',
      });
    });

    it('accepts valid email and matching password of at least MIN_PASSWORD_LENGTH characters', () => {
      expect(validateRegisterInput('jan@voorbeeld.nl', '12345678', '12345678')).toEqual({});
    });

    it('reports invalid email, too-short password, and mismatched confirmation simultaneously', () => {
      expect(validateRegisterInput('ongeldig', 'kort', 'anders')).toEqual({
        emailError: 'invalid',
        passwordError: 'too-short',
        confirmPasswordError: 'mismatch',
      });
    });
  });

  describe('validateNewPasswordInput', () => {
    it('reports required errors when both fields are empty', () => {
      expect(validateNewPasswordInput('', '')).toEqual({
        passwordError: 'required',
        confirmPasswordError: 'required',
      });
    });

    it('reports too-short and mismatch errors independently', () => {
      expect(validateNewPasswordInput('kort', 'kort')).toEqual({
        passwordError: 'too-short',
      });
      expect(validateNewPasswordInput('nieuw1234', 'anders123')).toEqual({
        confirmPasswordError: 'mismatch',
      });
    });

    it('accepts a valid matching new password', () => {
      expect(validateNewPasswordInput('nieuw1234', 'nieuw1234')).toEqual({});
    });
  });

  describe('validateChangePasswordInput', () => {
    it('reports required errors when all fields are empty', () => {
      expect(validateChangePasswordInput('', '', '')).toEqual({
        currentPasswordError: 'required',
        newPasswordError: 'required',
        confirmPasswordError: 'required',
      });
    });

    it('reports too-short and mismatch errors while accepting a non-empty current password', () => {
      expect(validateChangePasswordInput('oud', 'kort', 'anders')).toEqual({
        newPasswordError: 'too-short',
        confirmPasswordError: 'mismatch',
      });
    });

    it('accepts valid current, new, and confirmation passwords', () => {
      expect(validateChangePasswordInput('oud12345', 'nieuw1234', 'nieuw1234')).toEqual({});
    });
  });

  describe('parseAccountActionParams', () => {
    it('parses a valid resetPassword query string and trims oobCode', () => {
      expect(parseAccountActionParams('?mode=resetPassword&oobCode=%20abc123%20')).toEqual({
        kind: 'reset-password',
        oobCode: 'abc123',
      });
    });

    it('returns invalid when oobCode is missing or whitespace-only', () => {
      expect(parseAccountActionParams('?mode=resetPassword')).toEqual({ kind: 'invalid' });
      expect(parseAccountActionParams('?mode=resetPassword&oobCode=%20%20')).toEqual({
        kind: 'invalid',
      });
    });

    it('returns invalid for unsupported modes or empty query strings', () => {
      expect(parseAccountActionParams('?mode=verifyEmail&oobCode=abc123')).toEqual({
        kind: 'invalid',
      });
      expect(parseAccountActionParams('')).toEqual({ kind: 'invalid' });
    });
  });

  describe('getUserLabel', () => {
    it('prefers trimmed displayName when non-empty', () => {
      const user: AuthUser = {
        uid: 'u1',
        email: 'jan@voorbeeld.nl',
        displayName: '  Jan Jansen  ',
      };
      expect(getUserLabel(user)).toBe('Jan Jansen');
    });

    it('falls back to email when displayName is null or whitespace-only', () => {
      const userNullName: AuthUser = {
        uid: 'u2',
        email: 'jan@voorbeeld.nl',
        displayName: null,
      };
      const userBlankName: AuthUser = {
        uid: 'u3',
        email: '  sanne@voorbeeld.nl ',
        displayName: '   ',
      };
      expect(getUserLabel(userNullName)).toBe('jan@voorbeeld.nl');
      expect(getUserLabel(userBlankName)).toBe('sanne@voorbeeld.nl');
    });

    it('falls back to Account when neither displayName nor email is present', () => {
      const user: AuthUser = {
        uid: 'u4',
        email: null,
        displayName: null,
      };
      expect(getUserLabel(user)).toBe('Account');
    });
  });
});
