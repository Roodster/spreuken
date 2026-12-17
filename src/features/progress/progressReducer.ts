import type { SyncStatus } from '@/data/ports';
import type { PhraseRegion, PhraseType } from '@/domain/phrase';
import type { PracticeCount } from '@/domain/practice';
import {
  completeDaily,
  pinDaily,
  recordSeen,
  resetLearningProgress,
  setDailyRegions,
  setDailyTypes,
  setKnown,
  setPracticeCount,
  setTheme,
  toggleFavorite,
  touchUpdatedAt,
  type DailyPin,
  type Progress,
  type ThemePreference,
} from '@/domain/progress';

export type SaveStatus = 'idle' | 'saving' | 'error';

export type ProgressState =
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly error: Error }
  | {
      readonly status: 'ready';
      readonly progress: Progress;
      readonly saveStatus: SaveStatus;
      readonly syncStatus: SyncStatus;
      readonly hydrationVersion: number;
    };

export type ProgressAction =
  | { readonly type: 'loadStart' }
  | {
      readonly type: 'loadSuccess';
      readonly progress: Progress;
      readonly syncStatus?: SyncStatus;
      readonly hydrationVersion?: number;
    }
  | { readonly type: 'loadError'; readonly error: Error }
  | {
      readonly type: 'replaceProgress';
      readonly progress: Progress;
      readonly syncStatus?: SyncStatus;
      readonly hydrationVersion?: number;
    }
  | {
      readonly type: 'setKnown';
      readonly phraseId: string;
      readonly known: boolean;
      readonly updatedAt?: string;
    }
  | { readonly type: 'toggleFavorite'; readonly phraseId: string; readonly updatedAt?: string }
  | {
      readonly type: 'markSeen';
      readonly phraseId: string;
      readonly dateKey: string;
      readonly updatedAt?: string;
    }
  | { readonly type: 'completeDaily'; readonly dateKey: string; readonly updatedAt?: string }
  | { readonly type: 'setTheme'; readonly theme: ThemePreference; readonly updatedAt?: string }
  | {
      readonly type: 'setPracticeCount';
      readonly count: PracticeCount;
      readonly updatedAt?: string;
    }
  | {
      readonly type: 'setDailyTypes';
      readonly types: readonly PhraseType[];
      readonly updatedAt?: string;
    }
  | {
      readonly type: 'setDailyRegions';
      readonly regions: readonly PhraseRegion[];
      readonly updatedAt?: string;
    }
  | { readonly type: 'pinDaily'; readonly pin: DailyPin; readonly updatedAt?: string }
  | { readonly type: 'resetProgress'; readonly updatedAt?: string }
  | { readonly type: 'saveStart' }
  | { readonly type: 'saveSuccess' }
  | { readonly type: 'saveError' }
  | { readonly type: 'syncStatusChange'; readonly syncStatus: SyncStatus };

function assertNever(value: never): never {
  throw new Error(`Unhandled ProgressAction: ${JSON.stringify(value)}`);
}

function applyDomainUpdate(
  state: ProgressState,
  updater: (progress: Progress) => Progress,
  updatedAt?: string,
): ProgressState {
  if (state.status !== 'ready') {
    return state;
  }

  const nextProgress = updater(state.progress);
  if (nextProgress === state.progress) {
    return state;
  }

  return {
    ...state,
    progress: updatedAt !== undefined ? touchUpdatedAt(nextProgress, updatedAt) : nextProgress,
  };
}

function nextHydrationVersion(state: ProgressState, explicit?: number): number {
  if (explicit !== undefined) {
    return explicit;
  }
  return state.status === 'ready' ? state.hydrationVersion + 1 : 1;
}

/**
 * Pure reducer managing loading/ready/error progress state, sync status, and domain transitions.
 */
export function progressReducer(state: ProgressState, action: ProgressAction): ProgressState {
  switch (action.type) {
    case 'loadStart':
      return { status: 'loading' };
    case 'loadSuccess':
      return {
        status: 'ready',
        progress: action.progress,
        saveStatus: 'idle',
        syncStatus: action.syncStatus ?? 'local',
        hydrationVersion: nextHydrationVersion(state, action.hydrationVersion),
      };
    case 'loadError':
      return { status: 'error', error: action.error };
    case 'replaceProgress':
      return {
        status: 'ready',
        progress: action.progress,
        saveStatus: state.status === 'ready' ? state.saveStatus : 'idle',
        syncStatus: action.syncStatus ?? (state.status === 'ready' ? state.syncStatus : 'local'),
        hydrationVersion: nextHydrationVersion(state, action.hydrationVersion),
      };
    case 'setKnown':
      return applyDomainUpdate(
        state,
        (p) => setKnown(p, action.phraseId, action.known),
        action.updatedAt,
      );
    case 'toggleFavorite':
      return applyDomainUpdate(state, (p) => toggleFavorite(p, action.phraseId), action.updatedAt);
    case 'markSeen':
      return applyDomainUpdate(
        state,
        (p) => recordSeen(p, action.phraseId, action.dateKey),
        action.updatedAt,
      );
    case 'completeDaily':
      return applyDomainUpdate(state, (p) => completeDaily(p, action.dateKey), action.updatedAt);
    case 'setTheme':
      return applyDomainUpdate(state, (p) => setTheme(p, action.theme), action.updatedAt);
    case 'setPracticeCount':
      return applyDomainUpdate(state, (p) => setPracticeCount(p, action.count), action.updatedAt);
    case 'setDailyTypes':
      return applyDomainUpdate(state, (p) => setDailyTypes(p, action.types), action.updatedAt);
    case 'setDailyRegions':
      return applyDomainUpdate(state, (p) => setDailyRegions(p, action.regions), action.updatedAt);
    case 'pinDaily':
      return applyDomainUpdate(state, (p) => pinDaily(p, action.pin), action.updatedAt);
    case 'resetProgress':
      return applyDomainUpdate(state, (p) => resetLearningProgress(p, action.updatedAt), undefined);
    case 'saveStart':
      return state.status === 'ready' ? { ...state, saveStatus: 'saving' } : state;
    case 'saveSuccess':
      return state.status === 'ready' ? { ...state, saveStatus: 'idle' } : state;
    case 'saveError':
      return state.status === 'ready' ? { ...state, saveStatus: 'error' } : state;
    case 'syncStatusChange':
      return state.status === 'ready' ? { ...state, syncStatus: action.syncStatus } : state;
    default:
      return assertNever(action);
  }
}
