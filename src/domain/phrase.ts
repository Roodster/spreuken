export const PHRASE_TYPES = ['proverb', 'saying', 'idiom'] as const;

export type PhraseType = (typeof PHRASE_TYPES)[number];

export interface Phrase {
  readonly id: string;
  readonly text: string;
  readonly type: PhraseType;
  readonly meaning: string;
  readonly example: string;
}
