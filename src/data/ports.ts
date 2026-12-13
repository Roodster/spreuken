import type { AuthResult, AuthUser } from '@/domain/auth';
import type { Progress } from '@/domain/progress';

export interface ProgressRepository {
  load(): Promise<Progress>;
  save(progress: Progress): Promise<void>;
}

export class StorageUnavailableError extends Error {
  public override readonly name = 'StorageUnavailableError';

  public constructor(message = 'Local progress storage is unavailable') {
    super(message);
  }
}

export type AuthStateListener = (user: AuthUser | null) => void;

export interface AuthService {
  readonly isEnabled: boolean;
  subscribe(listener: AuthStateListener): () => void;
  getCurrentUser(): AuthUser | null;
  signInWithGoogle(): Promise<AuthResult<AuthUser>>;
  signInWithEmail(email: string, password: string): Promise<AuthResult<AuthUser>>;
  registerWithEmail(email: string, password: string): Promise<AuthResult<AuthUser>>;
  sendPasswordReset(email: string): Promise<AuthResult>;
  signOut(): Promise<AuthResult>;
  deleteAccount(): Promise<AuthResult>;
}
