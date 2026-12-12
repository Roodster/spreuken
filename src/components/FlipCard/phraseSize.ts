export type PhraseSize = 'lg' | 'md' | 'sm';

const LARGE_MAX_CHARS = 26;
const MEDIUM_MAX_CHARS = 52;

/**
 * Chooses a display typography scale step based on trimmed Dutch phrase length.
 */
export function getPhraseSizeClass(text: string): PhraseSize {
  const length = text.trim().length;

  if (length <= LARGE_MAX_CHARS) {
    return 'lg';
  }
  if (length <= MEDIUM_MAX_CHARS) {
    return 'md';
  }
  return 'sm';
}
