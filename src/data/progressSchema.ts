import { z } from 'zod';
import { isValidDateKey } from '@/domain/date';
import { PHRASE_REGIONS, PHRASE_TYPES } from '@/domain/phrase';
import {
  ALL_PHRASE_TYPES,
  DEFAULT_PRACTICE_COUNT,
  createEmptyProgress,
  normalizePhraseRegions,
  normalizePhraseTypes,
  type Progress,
} from '@/domain/progress';
import { MAX_SLUG_LENGTH, PHRASE_ID_PATTERN } from '@/domain/slug';

export const MAX_PROGRESS_ITEMS = 5000;

const phraseIdSchema = z.string().min(1).max(MAX_SLUG_LENGTH).regex(PHRASE_ID_PATTERN);
const dateKeySchema = z.string().refine(isValidDateKey, 'Invalid date key');
const themeSchema = z.enum(['system', 'light', 'dark']);
const practiceCountSchema = z
  .union([z.literal(5), z.literal(10), z.literal(20), z.literal('all')])
  .default(DEFAULT_PRACTICE_COUNT);
const dailyTypesSchema = z
  .array(z.enum(PHRASE_TYPES))
  .min(1)
  .max(PHRASE_TYPES.length)
  .transform((types) => normalizePhraseTypes(types))
  .default([...ALL_PHRASE_TYPES]);
const dailyRegionsSchema = z
  .array(z.enum(PHRASE_REGIONS))
  .max(PHRASE_REGIONS.length)
  .transform((regions) => normalizePhraseRegions(regions))
  .default([]);
const updatedAtSchema = z.iso.datetime().nullable().default(null);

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

const settingsSchema = z
  .object({
    theme: themeSchema.default('system'),
    practiceCount: practiceCountSchema,
    dailyTypes: dailyTypesSchema,
    dailyRegions: dailyRegionsSchema,
  })
  .default({
    theme: 'system',
    practiceCount: DEFAULT_PRACTICE_COUNT,
    dailyTypes: [...ALL_PHRASE_TYPES],
    dailyRegions: [],
  });

const sharedProgressFields = {
  settings: settingsSchema,
  known: z.array(phraseIdSchema).max(MAX_PROGRESS_ITEMS).default([]),
  favorites: z.array(phraseIdSchema).max(MAX_PROGRESS_ITEMS).default([]),
  seen: seenSchema.default({}),
  streak: streakSchema.default({ current: 0, longest: 0, lastDay: null }),
  daily: dailyPinSchema.nullable().default(null),
  updatedAt: updatedAtSchema,
};

export const progressSchema = z.object({
  schemaVersion: z.literal(2).default(2),
  ...sharedProgressFields,
}) satisfies z.ZodType<Progress>;

const rawProgressSchema = z.object({
  schemaVersion: z.union([z.literal(1), z.literal(2)]).default(2),
  ...sharedProgressFields,
});

export interface ParsedProgress {
  readonly progress: Progress;
  readonly wasValid: boolean;
}

/**
 * Validates unknown external data into a typed schemaVersion 2 Progress document,
 * losslessly upgrading valid schemaVersion 1 documents.
 * Never throws: invalid input yields an empty Progress with `wasValid: false`.
 */
export function parseProgress(raw: unknown): ParsedProgress {
  const result = rawProgressSchema.safeParse(raw);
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
      schemaVersion: 2,
      settings: {
        theme: data.settings.theme,
        practiceCount: data.settings.practiceCount,
        dailyTypes: data.settings.dailyTypes,
        dailyRegions: data.settings.dailyRegions,
      },
      known,
      favorites,
      seen: data.seen,
      streak: data.streak,
      daily: data.daily,
      updatedAt: data.updatedAt,
    },
    wasValid: true,
  };
}
