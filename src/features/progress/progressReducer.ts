import {
  completeDaily,
  createEmptyProgress,
  pinDaily,
  recordSeen,
  setKnown,
  setTheme,
  toggleFavorite,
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
    };

export type ProgressAction =
  | { readonly type: 'loadStart' }
  | { readonly type: 'loadSuccess'; readonly progress: Progress }
  | { readonly type: 'loadError'; readonly error: Error }
  | { readonly type: 'setKnown'; readonly phraseId: string; readonly known: boolean }
  | { readonly type: 'toggleFavorite'; readonly phraseId: string }
  | { readonly type: 'markSeen'; readonly phraseId: string; readonly dateKey: string }
  | { readonly type: 'completeDaily'; readonly dateKey: string }
  | { readonly type: 'setTheme'; readonly theme: ThemePreference }
  | { readonly type: 'pinDaily'; readonly pin: DailyPin }
  | { readonly type: 'resetProgress' }
  | { readonly type: 'saveStart' }
  | { readonly type: 'saveSuccess' }
  | { readonly type: 'saveError' };

function assertNever(value: never): never {
  throw new Error(`Unhandled ProgressAction: ${JSON.stringify(value)}`);
}

function applyDomainUpdate(
  state: ProgressState,
  updater: (progress: Progress) => Progress,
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
    progress: nextProgress,
  };
}

/**
 * Pure reducer managing loading/ready/error progress state and domain transitions.
 */
export function progressReducer(state: ProgressState, action: ProgressAction): ProgressState {
  switch (action.type) {
    case 'loadStart':
      return { status: 'loading' };
    case 'loadSuccess':
      return { status: 'ready', progress: action.progress, saveStatus: 'idle' };
    case 'loadError':
      return { status: 'error', error: action.error };
    case 'setKnown':
      return applyDomainUpdate(state, (p) => setKnown(p, action.phraseId, action.known));
    case 'toggleFavorite':
      return applyDomainUpdate(state, (p) => toggleFavorite(p, action.phraseId));
    case 'markSeen':
      return applyDomainUpdate(state, (p) => recordSeen(p, action.phraseId, action.dateKey));
    case 'completeDaily':
      return applyDomainUpdate(state, (p) => completeDaily(p, action.dateKey));
    case 'setTheme':
      return applyDomainUpdate(state, (p) => setTheme(p, action.theme));
    case 'pinDaily':
      return applyDomainUpdate(state, (p) => pinDaily(p, action.pin));
    case 'resetProgress':
      return applyDomainUpdate(state, (p) => setTheme(createEmptyProgress(), p.settings.theme));
    case 'saveStart':
      return state.status === 'ready' ? { ...state, saveStatus: 'saving' } : state;
    case 'saveSuccess':
      return state.status === 'ready' ? { ...state, saveStatus: 'idle' } : state;
    case 'saveError':
      return state.status === 'ready' ? { ...state, saveStatus: 'error' } : state;
    default:
      return assertNever(action);
  }
}
