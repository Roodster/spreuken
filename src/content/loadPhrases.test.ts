import { describe, expect, it } from 'vitest';
import { parsePhrasesFile, phrases } from './loadPhrases';

describe('loadPhrases (real dataset validity)', () => {
  it('loads and validates the real bundled phrases.json', () => {
    expect(phrases.length).toBeGreaterThanOrEqual(12);
    expect(Object.isFrozen(phrases)).toBe(true);
  });

  it('throws an Error listing all issues when data is invalid', () => {
    expect(() =>
      parsePhrasesFile({
        schemaVersion: 1,
        phrases: [{ id: 'BAD', text: 'x', type: 'unknown', meaning: 'short', example: 'short' }],
      }),
    ).toThrow(/Invalid phrases content:[\s\S]*phrases\.0\.id[\s\S]*phrases\.0\.text/);
  });
});
