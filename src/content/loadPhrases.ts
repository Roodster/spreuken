import type { Phrase } from '../domain/phrase';
import { phrasesFileSchema } from './phraseSchema';
import rawPhrases from './phrases.json';

/**
 * Validates raw phrases JSON data and returns a frozen phrase list.
 * Throws an Error listing every validation issue (path and message) on failure.
 */
export function parsePhrasesFile(raw: unknown): readonly Phrase[] {
  const result = phrasesFileSchema.safeParse(raw);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || '<root>'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid phrases content:\n${details}`);
  }

  return Object.freeze(result.data.phrases);
}

export const phrases: readonly Phrase[] = parsePhrasesFile(rawPhrases);
