import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { z } from 'zod';
import { phrasesFileSchema } from '../src/content/phraseSchema';
import {
  PHRASE_REGIONS,
  PHRASE_TYPES,
  type Phrase,
  type PhraseRegion,
  type PhraseType,
} from '../src/domain/phrase';

const MIN_YEARLY_PHRASES = 365;
const PHRASES_PATH = path.resolve(import.meta.dirname, '../src/content/phrases.json');

function extractRawPhraseId(raw: unknown, index: number): string {
  if (typeof raw !== 'object' || raw === null || !('phrases' in raw)) {
    return '<unknown>';
  }
  const list = (raw as { phrases?: unknown }).phrases;
  if (!Array.isArray(list)) {
    return '<unknown>';
  }
  const item: unknown = list[index];
  if (typeof item === 'object' && item !== null && 'id' in item) {
    const id = (item as { id?: unknown }).id;
    if (typeof id === 'string' && id.length > 0) {
      return id;
    }
  }
  return '<missing-id>';
}

function printValidationErrors(raw: unknown, issues: readonly z.core.$ZodIssue[]): void {
  console.error(`Content validation failed with ${String(issues.length)} error(s):`);
  for (const issue of issues) {
    const isPhraseIssue = issue.path[0] === 'phrases' && typeof issue.path[1] === 'number';
    if (isPhraseIssue) {
      const index = issue.path[1] as number;
      const id = extractRawPhraseId(raw, index);
      const field = issue.path.slice(2).join('.') || '<entry>';
      console.error(`  - index=${String(index)} id="${id}" (${field}): ${issue.message}`);
    } else {
      console.error(`  - ${issue.path.join('.') || '<root>'}: ${issue.message}`);
    }
  }
}

function printSummary(phrases: readonly Phrase[]): void {
  const counts: Record<PhraseType, number> = { proverb: 0, saying: 0, idiom: 0 };
  const regionCounts: Record<PhraseRegion, number> = { nl: 0, be: 0 };
  let shortest = phrases[0];
  let longest = phrases[0];

  for (const phrase of phrases) {
    counts[phrase.type] += 1;
    regionCounts[phrase.region] += 1;
    if (shortest && phrase.text.length < shortest.text.length) {
      shortest = phrase;
    }
    if (longest && phrase.text.length > longest.text.length) {
      longest = phrase;
    }
  }

  console.log(`Content valid: ${String(phrases.length)} phrase(s)`);
  for (const type of PHRASE_TYPES) {
    console.log(`  - ${type}: ${String(counts[type])}`);
  }
  for (const region of PHRASE_REGIONS) {
    console.log(`  - region ${region}: ${String(regionCounts[region])}`);
  }
  if (shortest && longest) {
    console.log(`  - shortest (${String(shortest.text.length)} chars): "${shortest.text}"`);
    console.log(`  - longest (${String(longest.text.length)} chars): "${longest.text}"`);
  }
  if (phrases.length < MIN_YEARLY_PHRASES) {
    console.warn(
      `Warning: fewer than ${String(MIN_YEARLY_PHRASES)} phrases: the daily card will repeat within a year`,
    );
  }
  for (const region of PHRASE_REGIONS) {
    if (regionCounts[region] < MIN_YEARLY_PHRASES) {
      console.warn(
        `Warning: region "${region}" has fewer than ${String(MIN_YEARLY_PHRASES)} phrases: daily cards filtered to this region will repeat within a year`,
      );
    }
  }
}

function main(): void {
  const fileText = readFileSync(PHRASES_PATH, 'utf8');
  let raw: unknown;

  try {
    raw = JSON.parse(fileText) as unknown;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Failed to parse ${PHRASES_PATH}: ${message}`);
    process.exit(1);
  }

  const parsed = phrasesFileSchema.safeParse(raw);
  if (!parsed.success) {
    printValidationErrors(raw, parsed.error.issues);
    process.exit(1);
  }

  printSummary(parsed.data.phrases);
}

main();
