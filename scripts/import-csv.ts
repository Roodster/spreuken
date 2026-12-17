import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'csv-parse/sync';
import { z } from 'zod';
import { phrasesFileSchema } from '../src/content/phraseSchema';
import type { Phrase } from '../src/domain/phrase';
import { rowsToPhrases, type CsvRow } from './lib/importRows';

const PHRASES_PATH = path.resolve(import.meta.dirname, '../src/content/phrases.json');

const csvRowsSchema = z.array(
  z.object({
    id: z.string().optional(),
    phrase: z.string().optional(),
    type: z.string().optional(),
    region: z.string().optional(),
    meaning: z.string().optional(),
    example: z.string().optional(),
    status: z.string().optional(),
  }),
) satisfies z.ZodType<CsvRow[]>;

function loadExistingPhrases(): readonly Phrase[] {
  if (!existsSync(PHRASES_PATH)) {
    return [];
  }

  const raw: unknown = JSON.parse(readFileSync(PHRASES_PATH, 'utf8'));
  const parsed = phrasesFileSchema.safeParse(raw);
  if (!parsed.success) {
    console.error('Existing phrases.json is invalid; fix it before importing:');
    for (const issue of parsed.error.issues) {
      console.error(`  - ${issue.path.join('.') || '<root>'}: ${issue.message}`);
    }
    process.exit(1);
  }

  return parsed.data.phrases;
}

function parseCsvFile(csvPath: string): CsvRow[] {
  const csvText = readFileSync(csvPath, 'utf8');
  const rawRows: unknown = parse(csvText, {
    columns: true,
    skip_empty_lines: true,
    bom: true,
    trim: true,
  });

  const parsedRows = csvRowsSchema.safeParse(rawRows);
  if (!parsedRows.success) {
    console.error('CSV format is invalid:');
    for (const issue of parsedRows.error.issues) {
      console.error(`  - ${issue.path.join('.') || '<csv>'}: ${issue.message}`);
    }
    process.exit(1);
  }

  return parsedRows.data;
}

function main(): void {
  const csvArg = process.argv[2];
  if (!csvArg) {
    console.error('Usage: pnpm content:import <path/to/file.csv>');
    process.exit(1);
  }

  const csvPath = path.resolve(process.cwd(), csvArg);
  if (!existsSync(csvPath)) {
    console.error(`CSV file not found: ${csvPath}`);
    process.exit(1);
  }

  const rows = parseCsvFile(csvPath);
  const existing = loadExistingPhrases();
  const result = rowsToPhrases(rows, existing);

  if (result.errors.length > 0) {
    console.error(`Import failed with ${String(result.errors.length)} error(s); nothing written:`);
    for (const error of result.errors) {
      const location = error.rowNumber > 0 ? `row ${String(error.rowNumber)}` : 'file';
      console.error(`  - ${location}: ${error.message}`);
    }
    process.exit(1);
  }

  const output = { schemaVersion: 1 as const, phrases: result.phrases };
  writeFileSync(PHRASES_PATH, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
  console.log(
    `Imported ${String(result.importedCount)} approved row(s) (${String(result.addedCount)} added, ${String(result.updatedCount)} updated, ${String(result.skippedCount)} skipped). Total phrases: ${String(result.phrases.length)}.`,
  );
}

main();
