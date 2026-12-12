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
