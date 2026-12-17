import { z } from 'zod';
import { PHRASE_REGIONS, PHRASE_TYPES, type Phrase } from '../domain/phrase';
import { normalizeForSearch } from '../domain/search';
import { MAX_SLUG_LENGTH, PHRASE_ID_PATTERN } from '../domain/slug';

export const MIN_TEXT_LENGTH = 3;
export const MAX_TEXT_LENGTH = 120;
export const MIN_MEANING_LENGTH = 5;
export const MIN_EXAMPLE_LENGTH = 10;
export const MAX_DESCRIPTION_LENGTH = 300;

export const phraseSchema = z.object({
  id: z
    .string()
    .min(1, 'id must not be empty')
    .max(MAX_SLUG_LENGTH, `id must be at most ${String(MAX_SLUG_LENGTH)} characters`)
    .regex(PHRASE_ID_PATTERN, 'id must be a lowercase kebab-case slug'),
  text: z
    .string()
    .trim()
    .min(MIN_TEXT_LENGTH, `text must be at least ${String(MIN_TEXT_LENGTH)} characters`)
    .max(MAX_TEXT_LENGTH, `text must be at most ${String(MAX_TEXT_LENGTH)} characters`),
  type: z.enum(PHRASE_TYPES),
  region: z.enum(PHRASE_REGIONS),
  meaning: z
    .string()
    .trim()
    .min(MIN_MEANING_LENGTH, `meaning must be at least ${String(MIN_MEANING_LENGTH)} characters`)
    .max(
      MAX_DESCRIPTION_LENGTH,
      `meaning must be at most ${String(MAX_DESCRIPTION_LENGTH)} characters`,
    ),
  example: z
    .string()
    .trim()
    .min(MIN_EXAMPLE_LENGTH, `example must be at least ${String(MIN_EXAMPLE_LENGTH)} characters`)
    .max(
      MAX_DESCRIPTION_LENGTH,
      `example must be at most ${String(MAX_DESCRIPTION_LENGTH)} characters`,
    ),
}) satisfies z.ZodType<Phrase>;

export interface PhrasesFile {
  readonly schemaVersion: 1;
  readonly phrases: readonly Phrase[];
}

export const phrasesFileSchema = z
  .object({
    schemaVersion: z.literal(1),
    phrases: z.array(phraseSchema),
  })
  .superRefine((data, ctx) => {
    const seenIds = new Set<string>();
    const seenNormalizedTexts = new Set<string>();

    data.phrases.forEach((phrase, index) => {
      if (seenIds.has(phrase.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['phrases', index, 'id'],
          message: `Duplicate phrase id "${phrase.id}"`,
        });
      } else {
        seenIds.add(phrase.id);
      }

      const normalizedText = normalizeForSearch(phrase.text);
      if (seenNormalizedTexts.has(normalizedText)) {
        ctx.addIssue({
          code: 'custom',
          path: ['phrases', index, 'text'],
          message: `Duplicate normalized phrase text "${phrase.text}"`,
        });
      } else {
        seenNormalizedTexts.add(normalizedText);
      }
    });
  }) satisfies z.ZodType<PhrasesFile>;
