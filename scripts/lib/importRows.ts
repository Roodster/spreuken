import { phraseSchema, phrasesFileSchema } from '../../src/content/phraseSchema';
import type { Phrase, PhraseRegion, PhraseType } from '../../src/domain/phrase';
import { normalizeForSearch } from '../../src/domain/search';
import { MAX_SLUG_LENGTH, slugify } from '../../src/domain/slug';

export interface CsvRow {
  readonly id?: string;
  readonly phrase?: string;
  readonly type?: string;
  readonly region?: string;
  readonly meaning?: string;
  readonly example?: string;
  readonly status?: string;
}

export interface ImportIssue {
  readonly rowNumber: number;
  readonly message: string;
}

export interface ImportResult {
  readonly phrases: readonly Phrase[];
  readonly importedCount: number;
  readonly addedCount: number;
  readonly updatedCount: number;
  readonly skippedCount: number;
  readonly errors: readonly ImportIssue[];
}

interface ImportState {
  readonly byId: Map<string, Phrase>;
  readonly existingIdByNormText: Map<string, string>;
  readonly usedIds: Set<string>;
  readonly seenCsvIds: Set<string>;
  readonly errors: ImportIssue[];
  importedCount: number;
  addedCount: number;
  updatedCount: number;
  skippedCount: number;
}

const APPROVED_STATUS = 'approved';

const TYPE_ALIASES: Readonly<Record<string, PhraseType>> = {
  proverb: 'proverb',
  spreekwoord: 'proverb',
  saying: 'saying',
  gezegde: 'saying',
  idiom: 'idiom',
  uitdrukking: 'idiom',
};

const REGION_ALIASES: Readonly<Record<string, PhraseRegion>> = {
  nl: 'nl',
  nederland: 'nl',
  nederlands: 'nl',
  dutch: 'nl',
  be: 'be',
  belgie: 'be',
  belgië: 'be',
  belgisch: 'be',
  vlaams: 'be',
  vlaanderen: 'be',
  flemish: 'be',
};

type RegionResolution =
  | { readonly ok: true; readonly region: PhraseRegion }
  | { readonly ok: false; readonly error: string };

function resolveRowRegion(
  rawRegionInput: string | undefined,
  existingPhrase: Phrase | undefined,
): RegionResolution {
  const rawRegion = (rawRegionInput ?? '').trim().toLowerCase();
  if (rawRegion.length === 0) {
    return { ok: true, region: existingPhrase?.region ?? 'nl' };
  }

  const mapped = REGION_ALIASES[rawRegion];
  if (!mapped) {
    return {
      ok: false,
      error: `Invalid region "${rawRegionInput ?? ''}" (expected nl/nederlands/dutch or be/vlaams/belgisch/flemish)`,
    };
  }

  return { ok: true, region: mapped };
}

function compareById(a: Phrase, b: Phrase): number {
  return a.id < b.id ? -1 : 1;
}

function resolveUniqueSlug(baseSlug: string, usedIds: ReadonlySet<string>): string {
  if (!usedIds.has(baseSlug)) {
    return baseSlug;
  }

  let suffix = 2;
  for (;;) {
    const suffixText = `-${String(suffix)}`;
    const maxBaseLength = MAX_SLUG_LENGTH - suffixText.length;
    const trimmedBase = baseSlug.slice(0, maxBaseLength).replace(/-+$/g, '');
    const candidate = `${trimmedBase}${suffixText}`;
    if (!usedIds.has(candidate)) {
      return candidate;
    }
    suffix += 1;
  }
}

type IdResolution =
  { readonly ok: true; readonly id: string } | { readonly ok: false; readonly error: string };

function resolveRowId(
  rawId: string,
  text: string,
  normText: string,
  state: ImportState,
): IdResolution {
  const existingIdForText = state.existingIdByNormText.get(normText);

  if (rawId.length > 0) {
    if (existingIdForText && existingIdForText !== rawId) {
      return {
        ok: false,
        error: `Cannot change id of existing phrase "${text}" (existing: "${existingIdForText}", given: "${rawId}")`,
      };
    }
    return { ok: true, id: rawId };
  }

  if (existingIdForText) {
    return { ok: true, id: existingIdForText };
  }

  const baseSlug = slugify(text);
  if (baseSlug.length === 0) {
    return { ok: false, error: `Could not generate a valid id slug from "${text}"` };
  }

  return { ok: true, id: resolveUniqueSlug(baseSlug, state.usedIds) };
}

function processRow(row: CsvRow, rowNumber: number, state: ImportState): void {
  const status = (row.status ?? '').trim().toLowerCase();
  if (status !== APPROVED_STATUS) {
    state.skippedCount += 1;
    return;
  }

  const rawType = (row.type ?? '').trim().toLowerCase();
  const mappedType = TYPE_ALIASES[rawType];
  if (!mappedType) {
    state.errors.push({
      rowNumber,
      message: `Invalid type "${row.type ?? ''}" (expected proverb/saying/idiom or spreekwoord/gezegde/uitdrukking)`,
    });
    return;
  }

  const rawId = (row.id ?? '').trim();
  const text = (row.phrase ?? '').trim();
  const normText = normalizeForSearch(text);
  const idResolution = resolveRowId(rawId, text, normText, state);

  if (!idResolution.ok) {
    state.errors.push({ rowNumber, message: idResolution.error });
    return;
  }

  const id = idResolution.id;
  if (state.seenCsvIds.has(id)) {
    state.errors.push({ rowNumber, message: `Duplicate phrase id "${id}" within CSV` });
    return;
  }

  const existingPhrase = state.byId.get(id);
  const regionResolution = resolveRowRegion(row.region, existingPhrase);
  if (!regionResolution.ok) {
    state.errors.push({ rowNumber, message: regionResolution.error });
    return;
  }

  const validated = phraseSchema.safeParse({
    id,
    text,
    type: mappedType,
    region: regionResolution.region,
    meaning: (row.meaning ?? '').trim(),
    example: (row.example ?? '').trim(),
  });
  if (!validated.success) {
    for (const issue of validated.error.issues) {
      state.errors.push({
        rowNumber,
        message: `${issue.path.join('.') || 'row'}: ${issue.message}`,
      });
    }
    return;
  }

  const isUpdate = state.byId.has(id);
  state.byId.set(id, validated.data);
  state.usedIds.add(id);
  state.seenCsvIds.add(id);
  state.existingIdByNormText.set(normText, id);
  state.importedCount += 1;
  if (isUpdate) {
    state.updatedCount += 1;
  } else {
    state.addedCount += 1;
  }
}

/**
 * Pure CSV-to-phrases merger: filters to approved rows, maps Dutch/English types,
 * preserves existing phrase ids, resolves slug collisions, and validates all entries.
 */
export function rowsToPhrases(rows: readonly CsvRow[], existing: readonly Phrase[]): ImportResult {
  const state: ImportState = {
    byId: new Map(),
    existingIdByNormText: new Map(),
    usedIds: new Set(),
    seenCsvIds: new Set(),
    errors: [],
    importedCount: 0,
    addedCount: 0,
    updatedCount: 0,
    skippedCount: 0,
  };

  for (const phrase of existing) {
    state.byId.set(phrase.id, phrase);
    state.existingIdByNormText.set(normalizeForSearch(phrase.text), phrase.id);
    state.usedIds.add(phrase.id);
  }

  rows.forEach((row, index) => {
    processRow(row, index + 2, state);
  });

  const sorted = [...state.byId.values()].sort(compareById);
  const fileCheck = phrasesFileSchema.safeParse({ schemaVersion: 1, phrases: sorted });
  if (!fileCheck.success) {
    for (const issue of fileCheck.error.issues) {
      state.errors.push({
        rowNumber: 0,
        message: `${issue.path.join('.') || '<file>'}: ${issue.message}`,
      });
    }
  }

  return {
    phrases: sorted,
    importedCount: state.importedCount,
    addedCount: state.addedCount,
    updatedCount: state.updatedCount,
    skippedCount: state.skippedCount,
    errors: state.errors,
  };
}
