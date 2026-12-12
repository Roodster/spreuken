import { z } from 'zod';

const envSchema = z.object({
  VITE_BACKEND: z.enum(['local', 'firebase']).default('local'),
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
