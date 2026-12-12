import { z } from 'zod';
import { isValidDateKey } from '@/domain/date';
import { createEmptyProgress, type Progress } from '@/domain/progress';
import { MAX_SLUG_LENGTH, PHRASE_ID_PATTERN } from '@/domain/slug';

export const MAX_PROGRESS_ITEMS = 5000;

const phraseIdSchema = z.string().min(1).max(MAX_SLUG_LENGTH).regex(PHRASE_ID_PATTERN);
const dateKeySchema = z.string().refine(isValidDateKey, 'Invalid date key');
const themeSchema = z.enum(['system', 'light', 'dark']);

const streakSchema = z
  .object({
    current: z.number().int().min(0).default(0),
    longest: z.number().int().min(0).default(0),
    lastDay: dateKeySchema.nullable().default(null),
  })
  .refine((streak) => streak.longest >= streak.current, {
    message: 'streak.longest must be >= streak.current',
    path: ['longest'],
  });

const dailyPinSchema = z.object({
  dateKey: dateKeySchema,
  phraseId: phraseIdSchema,
});

const seenSchema = z
  .record(phraseIdSchema, dateKeySchema)
  .refine((record) => Object.keys(record).length <= MAX_PROGRESS_ITEMS, {
    message: `seen must have at most ${String(MAX_PROGRESS_ITEMS)} entries`,
  });

export const progressSchema = z.object({
  schemaVersion: z.literal(1).default(1),
  settings: z
    .object({
      theme: themeSchema.default('system'),
    })
    .default({ theme: 'system' }),
  known: z.array(phraseIdSchema).max(MAX_PROGRESS_ITEMS).default([]),
  favorites: z.array(phraseIdSchema).max(MAX_PROGRESS_ITEMS).default([]),
  seen: seenSchema.default({}),
  streak: streakSchema.default({ current: 0, longest: 0, lastDay: null }),
  daily: dailyPinSchema.nullable().default(null),
}) satisfies z.ZodType<Progress>;

export interface ParsedProgress {
  readonly progress: Progress;
  readonly wasValid: boolean;
}

/**
 * Validates unknown external data into a typed Progress document.
 * Never throws: invalid input yields an empty Progress with `wasValid: false`.
 */
export function parseProgress(raw: unknown): ParsedProgress {
  const result = progressSchema.safeParse(raw);
  if (!result.success) {
    return {
      progress: createEmptyProgress(),
      wasValid: false,
    };
  }

  const data = result.data;
  const known = [...new Set(data.known)].sort((a, b) => (a < b ? -1 : 1));
  const favorites = [...new Set(data.favorites)].sort((a, b) => (a < b ? -1 : 1));

  return {
    progress: {
      ...data,
      known,
      favorites,
    },
    wasValid: true,
  };
}
