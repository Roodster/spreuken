import { describe, expect, it } from 'vitest';
import { parsePhrasesFile, phrases } from './loadPhrases';

describe('loadPhrases (real dataset validity)', () => {
  it('loads and validates the real bundled phrases.json with both nl and be regions', () => {
    expect(phrases.length).toBeGreaterThanOrEqual(1079);
    expect(Object.isFrozen(phrases)).toBe(true);
    const nlCount = phrases.filter((phrase) => phrase.region === 'nl').length;
    const beCount = phrases.filter((phrase) => phrase.region === 'be').length;
    expect(nlCount).toBeGreaterThanOrEqual(1061);
    expect(beCount).toBeGreaterThanOrEqual(18);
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
