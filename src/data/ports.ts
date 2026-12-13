import type { AuthResult, AuthUser } from '@/domain/auth';
import type { Progress } from '@/domain/progress';

export type SyncStatus = 'local' | 'synced' | 'syncing' | 'offline' | 'error';

export type CloudSyncErrorReason = 'offline' | 'error';

export class CloudSyncError extends Error {
  public override readonly name = 'CloudSyncError';
  public readonly reason: CloudSyncErrorReason;

  public constructor(
    reason: CloudSyncErrorReason,
    message = reason === 'offline' ? 'Device is offline' : 'Cloud progress sync failed',
    options?: { readonly cause?: unknown },
  ) {
    super(message, options);
    this.reason = reason;
  }
}

export interface ProgressRepository {
  load(): Promise<Progress>;
  save(progress: Progress): Promise<void>;
  clear?(): Promise<void>;
}

export interface RemoteProgressRepository {
  load(uid: string): Promise<Progress | null>;
  save(uid: string, progress: Progress): Promise<void>;
  delete(uid: string): Promise<void>;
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
