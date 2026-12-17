export const PHRASE_TYPES = ['proverb', 'saying', 'idiom'] as const;

export type PhraseType = (typeof PHRASE_TYPES)[number];

export const PHRASE_REGIONS = ['nl', 'be'] as const;

export type PhraseRegion = (typeof PHRASE_REGIONS)[number];

export interface Phrase {
  readonly id: string;
  readonly text: string;
  readonly type: PhraseType;
  readonly region: PhraseRegion;
  readonly meaning: string;
  readonly example: string;
}
