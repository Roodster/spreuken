import type { Env } from '@/config/env';
import { LocalProgressRepository } from '@/data/local/LocalProgressRepository';
import type { ProgressRepository } from '@/data/ports';
import type { Clock } from '@/domain/date';

export interface Services {
  readonly clock: Clock;
  readonly createProgressRepository: () => ProgressRepository;
}

/**
 * Composition-root service factory selecting concrete adapters from validated env.
 */
export function createServices(env: Env): Services {
  switch (env.VITE_BACKEND) {
    case 'local':
      return {
        clock: () => new Date(),
        createProgressRepository: () => new LocalProgressRepository(),
      };
    case 'firebase':
      throw new Error('Firebase backend is not available yet (implemented in R05).');
  }
}
