const SEED_BYTES = 8;
const MIN_SEED_LENGTH = 8;
const BASE36_RADIX = 36;

/**
 * Generates an unpredictable base-36 practice session seed (at least 8 characters).
 * Impure by design; must stay outside src/domain.
 */
export function createPracticeSeed(): string {
  const bytes = new Uint8Array(SEED_BYTES);
  crypto.getRandomValues(bytes);

  let value = 0n;
  for (const byte of bytes) {
    value = (value << 8n) | BigInt(byte);
  }

  return value.toString(BASE36_RADIX).padStart(MIN_SEED_LENGTH, '0');
}
