import { createContext, useContext } from 'react';
import type { AuthResult, AuthUser } from '@/domain/auth';

export type AuthState =
  | { readonly status: 'disabled' }
  | { readonly status: 'loading' }
  | { readonly status: 'signed-out' }
  | { readonly status: 'signed-in'; readonly user: AuthUser };

export interface AuthContextValue {
  readonly state: AuthState;
  readonly isMock: boolean;
  readonly signInWithEmail: (email: string, password: string) => Promise<AuthResult<AuthUser>>;
  readonly registerWithEmail: (email: string, password: string) => Promise<AuthResult<AuthUser>>;
  readonly sendPasswordReset: (email: string) => Promise<AuthResult>;
  readonly verifyPasswordResetCode: (oobCode: string) => Promise<AuthResult<string>>;
  readonly confirmPasswordReset: (oobCode: string, newPassword: string) => Promise<AuthResult>;
  readonly changePassword: (currentPassword: string, newPassword: string) => Promise<AuthResult>;
  readonly signOut: () => Promise<AuthResult>;
  readonly deleteAccount: (currentPassword: string) => Promise<AuthResult>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
