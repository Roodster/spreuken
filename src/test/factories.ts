import { PHRASE_TYPES, type Phrase } from '../domain/phrase';

let phraseSequence = 0;

/**
 * Creates a valid, unique synthetic Phrase for unit and component tests.
 */
export function makePhrase(overrides: Partial<Phrase> = {}): Phrase {
  phraseSequence += 1;
  const index = phraseSequence;
  const type = PHRASE_TYPES[(index - 1) % PHRASE_TYPES.length] ?? 'proverb';

  return {
    id: `test-spreuk-${String(index)}`,
    text: `Test spreuk nummer ${String(index)}`,
    type,
    region: 'nl',
    meaning: `Betekenis van test spreuk nummer ${String(index)}.`,
    example: `Dit is een voorbeeldzin voor test spreuk nummer ${String(index)}.`,
    ...overrides,
  };
}

/**
 * Creates an array of valid, unique synthetic Phrases for tests.
 */
export function makePhrases(
  count: number,
  overridesFn?: (index: number) => Partial<Phrase>,
): Phrase[] {
  return Array.from({ length: count }, (_, index) =>
    makePhrase(overridesFn ? overridesFn(index) : {}),
  );
}
