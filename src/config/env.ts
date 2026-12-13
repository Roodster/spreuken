import { z } from 'zod';

const REQUIRED_FIREBASE_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

const envSchema = z
  .object({
    VITE_BACKEND: z.enum(['local', 'firebase']).default('local'),
    VITE_AUTH_MODE: z.enum(['auto', 'mock', 'disabled']).default('auto'),
    VITE_FIREBASE_API_KEY: z.string().optional(),
    VITE_FIREBASE_AUTH_DOMAIN: z.string().optional(),
    VITE_FIREBASE_PROJECT_ID: z.string().optional(),
    VITE_FIREBASE_APP_ID: z.string().optional(),
    VITE_FIREBASE_USE_EMULATOR: z.enum(['true', 'false']).default('false'),
  })
  .superRefine((data, ctx) => {
    if (data.VITE_BACKEND !== 'firebase') {
      return;
    }

    if (data.VITE_AUTH_MODE === 'mock') {
      ctx.addIssue({
        code: 'custom',
        path: ['VITE_AUTH_MODE'],
        message: 'VITE_AUTH_MODE=mock cannot be used when VITE_BACKEND=firebase',
      });
    }

    for (const key of REQUIRED_FIREBASE_KEYS) {
      const value = data[key];
      if (typeof value !== 'string' || value.trim().length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: 'Required when VITE_BACKEND=firebase',
        });
      }
    }
  });

export type Env = Readonly<z.infer<typeof envSchema>>;

/**
 * Parses and validates environment variables into a frozen typed config object.
 */
export function parseEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);

  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  return Object.freeze(result.data);
}

export const env: Env = parseEnv(import.meta.env);
