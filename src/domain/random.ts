const FNV_OFFSET_BASIS = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
const MULBERRY_INCREMENT = 0x6d2b79f5;
const UINT32_RANGE = 4_294_967_296;

/**
 * Hashes an arbitrary string into a deterministic unsigned 32-bit seed using FNV-1a.
 */
export function hashStringToSeed(input: string): number {
  let hash = FNV_OFFSET_BASIS;

  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, FNV_PRIME);
  }

  return hash >>> 0;
}

/**
 * Creates a deterministic Mulberry32 pseudo-random number generator producing floats in [0, 1).
 */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;

  return (): number => {
    state = (state + MULBERRY_INCREMENT) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / UINT32_RANGE;
  };
}

/**
 * Returns a new array containing the items shuffled via Fisher-Yates without mutating the input.
 */
export function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const current = result[i];
    const target = result[j];

    if (current !== undefined && target !== undefined) {
      result[i] = target;
      result[j] = current;
    }
  }

  return result;
}
