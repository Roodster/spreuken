export const MAX_SLUG_LENGTH = 80;
export const PHRASE_ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const COMBINING_MARKS_PATTERN = /[\u0300-\u036f]/g;
const APOSTROPHE_PATTERN = /['’`ʼ]/g;
const NON_ALNUM_PATTERN = /[^a-z0-9]+/g;
const EDGE_DASH_PATTERN = /^-+|-+$/g;

/**
 * Converts a Dutch phrase into a normalized ASCII slug (max 80 chars, cut on a dash boundary).
 */
export function slugify(text: string): string {
  const normalized = text
    .normalize('NFD')
    .replace(COMBINING_MARKS_PATTERN, '')
    .toLowerCase()
    .replace(APOSTROPHE_PATTERN, '')
    .replace(NON_ALNUM_PATTERN, '-')
    .replace(EDGE_DASH_PATTERN, '');

  if (normalized.length <= MAX_SLUG_LENGTH) {
    return normalized;
  }

  const boundarySlice = normalized.slice(0, MAX_SLUG_LENGTH + 1);
  const lastDash = boundarySlice.lastIndexOf('-');

  if (lastDash > 0) {
    return boundarySlice.slice(0, lastDash);
  }

  return normalized.slice(0, MAX_SLUG_LENGTH);
}
