import type { Phrase } from '@/domain/phrase';

export interface PracticeSessionState {
  readonly index: number;
  readonly answers: Readonly<Record<string, boolean>>;
  readonly flipped: boolean;
}

export type PracticeSessionAction =
  | { readonly type: 'flip'; readonly flipped: boolean }
  | { readonly type: 'answer'; readonly phraseId: string; readonly known: boolean }
  | { readonly type: 'restart' };

export interface PracticeSummaryData {
  readonly total: number;
  readonly knownCount: number;
  readonly missed: readonly Phrase[];
  readonly allKnown: boolean;
}

function assertNever(value: never): never {
  throw new Error(`Unhandled PracticeSessionAction: ${JSON.stringify(value)}`);
}

/**
 * Returns the initial state for a practice session.
 */
export function createInitialPracticeState(): PracticeSessionState {
  return {
    index: 0,
    answers: {},
    flipped: false,
  };
}

/**
 * Pure reducer managing card index, flip state, and recorded answers during a practice session.
 */
export function practiceReducer(
  state: PracticeSessionState,
  action: PracticeSessionAction,
): PracticeSessionState {
  switch (action.type) {
    case 'flip':
      if (state.flipped === action.flipped) {
        return state;
      }
      return {
        ...state,
        flipped: action.flipped,
      };
    case 'answer':
      return {
        index: state.index + 1,
        answers: {
          ...state.answers,
          [action.phraseId]: action.known,
        },
        flipped: false,
      };
    case 'restart':
      return createInitialPracticeState();
    default:
      return assertNever(action);
  }
}

/**
 * Returns true once all cards in the session have been answered.
 */
export function isFinished(state: PracticeSessionState, total: number): boolean {
  return total === 0 || state.index >= total;
}

/**
 * Summarizes session answers into known count and missed phrases in session order.
 */
export function buildSummary(
  phrases: readonly Phrase[],
  answers: Readonly<Record<string, boolean>>,
): PracticeSummaryData {
  const missed: Phrase[] = [];
  let knownCount = 0;

  for (const phrase of phrases) {
    if (answers[phrase.id] === true) {
      knownCount += 1;
    } else {
      missed.push(phrase);
    }
  }

  return {
    total: phrases.length,
    knownCount,
    missed,
    allKnown: phrases.length > 0 && missed.length === 0,
  };
}
