import { createEmptyProgress, type Progress } from '@/domain/progress';
import type { ProgressRepository } from '../ports';

export class InMemoryProgressRepository implements ProgressRepository {
  private current: Progress;
  private nextLoadError: Error | null = null;
  private nextSaveError: Error | null = null;
  public readonly savedCalls: Progress[] = [];

  public constructor(initial: Progress = createEmptyProgress()) {
    this.current = initial;
  }

  public failNextLoad(error: Error = new Error('Simulated load failure')): void {
    this.nextLoadError = error;
  }

  public failNextSave(error: Error = new Error('Simulated save failure')): void {
    this.nextSaveError = error;
  }

  public getSnapshot(): Progress {
    return this.current;
  }

  public load(): Promise<Progress> {
    if (this.nextLoadError) {
      const error = this.nextLoadError;
      this.nextLoadError = null;
      return Promise.reject(error);
    }
    return Promise.resolve(this.current);
  }

  public save(progress: Progress): Promise<void> {
    if (this.nextSaveError) {
      const error = this.nextSaveError;
      this.nextSaveError = null;
      return Promise.reject(error);
    }
    this.current = progress;
    this.savedCalls.push(progress);
    return Promise.resolve();
  }

  public clear(): Promise<void> {
    this.current = createEmptyProgress();
    return Promise.resolve();
  }
}
