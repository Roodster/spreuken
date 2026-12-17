#!/usr/bin/env python3
"""Unify heterogeneous Dutch proverb/saying/idiom CSV files into a single Spreuken CSV.

Reads all CSV files from ``data/`` (supporting both the Wikipedia spreekwoorden format
and the uitdrukkingen/gezegden format), normalizes punctuation and whitespace,
deduplicates across files, classifies uitdrukkingen vs gezegden, preserves existing
immutable IDs from ``src/content/phrases.json``, and writes a single master CSV
compatible with ``pnpm content:import``.
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import sys
import unicodedata
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable, Mapping, Sequence

CSV_FIELDNAMES: tuple[str, ...] = ("id", "phrase", "type", "region", "meaning", "example", "status")
TERMINAL_PUNCTUATION: tuple[str, ...] = (".", "?", "!", "…")

TYPE_PROVERB = "spreekwoord"
TYPE_SAYING = "gezegde"
TYPE_IDIOM = "uitdrukking"

REGION_NL = "nl"
REGION_BE = "be"

REGION_ALIASES: Mapping[str, str] = {
    "nl": REGION_NL,
    "nederland": REGION_NL,
    "nederlands": REGION_NL,
    "dutch": REGION_NL,
    "be": REGION_BE,
    "belgie": REGION_BE,
    "belgië": REGION_BE,
    "belgisch": REGION_BE,
    "vlaams": REGION_BE,
    "vlaanderen": REGION_BE,
    "flemish": REGION_BE,
}

EN_TO_NL_TYPE: Mapping[str, str] = {
    "proverb": TYPE_PROVERB,
    "spreekwoord": TYPE_PROVERB,
    "saying": TYPE_SAYING,
    "gezegde": TYPE_SAYING,
    "idiom": TYPE_IDIOM,
    "uitdrukking": TYPE_IDIOM,
}

# Common determiners, prepositions, adjectives, and numerals that precede a plural/singular
# noun ending in "-en" (rather than a verbal infinitive).
NOUN_MODIFIERS: frozenset[str] = frozenset(
    {
        "de",
        "het",
        "een",
        "geen",
        "zijn",
        "haar",
        "mijn",
        "je",
        "jouw",
        "uw",
        "ons",
        "onze",
        "hun",
        "z'n",
        "d'r",
        "m'n",
        "twee",
        "drie",
        "vier",
        "vijf",
        "zes",
        "zeven",
        "acht",
        "negen",
        "tien",
        "twaalf",
        "honderd",
        "duizend",
        "alle",
        "beide",
        "beiden",
        "vele",
        "veel",
        "weinig",
        "enkele",
        "eigen",
        "andere",
        "vreemde",
        "andermans",
        "iemands",
        "mooie",
        "goede",
        "kwade",
        "slechte",
        "grote",
        "kleine",
        "oude",
        "nieuwe",
        "lange",
        "korte",
        "hoge",
        "lage",
        "volle",
        "lege",
        "blote",
        "kale",
        "warme",
        "koude",
        "zware",
        "lichte",
        "open",
        "gesloten",
        "zwarte",
        "witte",
        "rode",
        "groene",
        "blauwe",
        "gouden",
        "zilveren",
        "ijzeren",
        "houten",
        "stenen",
        "glazen",
        "dikke",
        "dunne",
        "hete",
        "natte",
        "droge",
        "harde",
        "zachte",
        "scherpe",
        "stompe",
        "scheve",
        "rechte",
        "eerste",
        "tweede",
        "derde",
        "laatste",
        "halve",
        "hele",
        "vrije",
        "rijke",
        "arme",
        "jonge",
        "dode",
        "dooie",
        "levende",
        "gekke",
        "wijze",
        "domme",
        "slimme",
        "sterke",
        "zwakke",
        "snelle",
        "trage",
        "stille",
        "luide",
        "zuivere",
        "vuile",
        "schone",
        "diepe",
        "ondiepe",
        "brede",
        "smalle",
        "vaste",
        "losse",
        "ware",
        "valse",
        "echte",
        "neppe",
        "vriendelijke",
        "boze",
        "blije",
        "droevige",
        "grijze",
        "bruine",
        "gele",
        "paarse",
        "oranje",
        "roze",
        "fijne",
        "grove",
        "ruwe",
        "gladde",
        "zoete",
        "zure",
        "bittere",
        "zoute",
        "vette",
        "magere",
        "verse",
        "rotte",
        "rijpe",
        "groene",
        "blinde",
        "dove",
        "stomme",
        "lamme",
        "kreupele",
        "zieke",
        "gezonde",
        "mank",
        "der",
        "des",
        "den",
        "van",
        "in",
        "op",
        "met",
        "uit",
        "voor",
        "onder",
        "over",
        "tussen",
        "zonder",
        "door",
        "naar",
        "bij",
        "aan",
        "tegen",
        "achter",
        "naast",
        "binnen",
        "buiten",
        "langs",
        "rond",
        "om",
        "tot",
        "als",
    }
)

# Nouns/adjectives/adverbs ending in "-en" that frequently close non-verbal sayings.
NON_VERB_EN_WORDS: frozenset[str] = frozenset(
    {
        "aangezien",
        "achterstevoren",
        "alleen",
        "benenwagen",
        "binnen",
        "boven",
        "buiten",
        "dagen",
        "eigen",
        "eieren",
        "gasten",
        "geleden",
        "gisteren",
        "handen",
        "heren",
        "honden",
        "jaren",
        "jongen",
        "kinderen",
        "kleren",
        "mensen",
        "midden",
        "morgen",
        "ogen",
        "open",
        "oren",
        "regen",
        "samen",
        "tegen",
        "tijden",
        "tussen",
        "veren",
        "voeten",
        "vrienden",
        "wagen",
        "wapen",
        "wezen",
        "woorden",
        "zaken",
        "zeven",
    }
)

# Infinitive verbs that frequently open an idiom clause (e.g. "Weten waar Abraham...").
LEADING_INFINITIVES: frozenset[str] = frozenset(
    {
        "blijven",
        "breken",
        "brengen",
        "dansen",
        "denken",
        "doen",
        "dragen",
        "drinken",
        "eten",
        "gaan",
        "geven",
        "gooien",
        "halen",
        "hebben",
        "horen",
        "houden",
        "huilen",
        "kennen",
        "kiezen",
        "kijken",
        "klimmen",
        "komen",
        "kopen",
        "krijgen",
        "lachen",
        "laten",
        "leggen",
        "leven",
        "liggen",
        "lopen",
        "maken",
        "nemen",
        "praten",
        "roeien",
        "schieten",
        "schitteren",
        "slaan",
        "slapen",
        "spelen",
        "spreken",
        "springen",
        "staan",
        "steken",
        "sterven",
        "trekken",
        "vallen",
        "vechten",
        "vinden",
        "vissen",
        "vliegen",
        "voelen",
        "vragen",
        "wachten",
        "werken",
        "werpen",
        "weten",
        "worden",
        "zeggen",
        "zetten",
        "zien",
        "zijn",
        "zitten",
        "zoeken",
        "zwemmen",
    }
)

IRREGULAR_INFINITIVE_SUFFIXES: tuple[str, ...] = ("gaan", "staan", "slaan", "doen", "zien")
IRREGULAR_INFINITIVES: frozenset[str] = frozenset(
    {"zijn", "gaan", "staan", "doen", "slaan", "zien"}
)

PLACEHOLDER_MEANING_PATTERN = re.compile(
    r"^\(?\s*betekenis\s+niet\s+beschikbaar",
    re.IGNORECASE,
)
VULGAR_NOTE_PATTERN = re.compile(r"\bvulgair\b", re.IGNORECASE)
VULGAR_PHRASE_PATTERN = re.compile(
    r"\b(?:schijt\w*|beschijt\w*|pissen|schijthuis)\b|schuiten\s+uit\s+hetzelfde\s+gat",
    re.IGNORECASE,
)
WHITESPACE_PATTERN = re.compile(r"\s+")
NON_ALNUM_PATTERN = re.compile(r"[^a-z0-9]+")
WORD_TOKEN_PATTERN = re.compile(r"[a-zA-ZÀ-ÿ'’-]+")


@dataclass(frozen=True)
class RawEntry:
    source_file: str
    row_number: int
    phrase: str
    meaning: str
    example: str
    explicit_type: str | None
    explicit_region: str | None = None
    note: str = ""


@dataclass(frozen=True)
class UnifiedRow:
    id: str
    phrase: str
    type: str
    region: str
    meaning: str
    example: str
    status: str


@dataclass(frozen=True)
class BuildReport:
    rows: tuple[UnifiedRow, ...]
    files_read: int
    raw_rows: int
    approved_count: int
    rejected_count: int
    duplicate_count: int
    preserved_existing_count: int
    counts_by_type: Mapping[str, int]


def clean_whitespace(text: str) -> str:
    """Collapse internal whitespace runs and strip leading/trailing whitespace."""
    return WHITESPACE_PATTERN.sub(" ", text).strip()


def normalize_key(text: str) -> str:
    """Create a diacritic-, case-, and punctuation-insensitive key for deduplication."""
    decomposed = unicodedata.normalize("NFD", text)
    stripped = "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")
    return NON_ALNUM_PATTERN.sub(" ", stripped.lower()).strip()


def ensure_terminal_period(text: str) -> str:
    """Ensure a phrase ends with terminal punctuation (defaulting to a period)."""
    cleaned = clean_whitespace(text)
    if not cleaned:
        return ""
    if cleaned.endswith(TERMINAL_PUNCTUATION):
        return cleaned
    return f"{cleaned}."


def _is_infinitive_token(word: str, prev_word: str | None) -> bool:
    lower = word.lower().strip("'-’")
    if not lower:
        return False
    if lower in IRREGULAR_INFINITIVES:
        return True
    if any(lower.endswith(suffix) for suffix in IRREGULAR_INFINITIVE_SUFFIXES):
        return True
    if not lower.endswith("en") or len(lower) <= 3:
        return False
    if lower in NON_VERB_EN_WORDS:
        return False
    if prev_word is not None and prev_word.lower().strip("'-’") in NOUN_MODIFIERS:
        return False
    return True


def classify_expression_type(phrase: str) -> str:
    """Classify a mixed uitdrukking/gezegde entry into 'uitdrukking' or 'gezegde'.

    Verbal expressions cited in infinitive form (ending in a verbal infinitive or
    starting with an infinitive clause) map to ``uitdrukking``. Fixed non-verbal
    phrases, comparisons, and finite-clause sayings map to ``gezegde``.
    """
    cleaned = clean_whitespace(phrase)
    # Inspect tokens with and without trailing parentheticals (e.g. "(draaien)" vs "(aan gevaar)").
    variants = [cleaned]
    without_parens = re.sub(r"\([^)]*\)\s*[.?!…]*$", "", cleaned).strip()
    if without_parens and without_parens != cleaned:
        variants.append(without_parens)

    for variant in variants:
        primary_segment = variant.split("/")[0].strip()
        tokens = WORD_TOKEN_PATTERN.findall(primary_segment)
        if not tokens:
            continue

        if tokens[0].lower() in LEADING_INFINITIVES:
            return TYPE_IDIOM

        prev = tokens[-2] if len(tokens) >= 2 else None
        if _is_infinitive_token(tokens[-1], prev):
            return TYPE_IDIOM

        all_tokens = WORD_TOKEN_PATTERN.findall(variant)
        if len(all_tokens) >= 2 and _is_infinitive_token(all_tokens[-1], all_tokens[-2]):
            return TYPE_IDIOM

    return TYPE_SAYING


def _is_rejected_entry(phrase: str, meaning: str, example: str, note: str = "") -> bool:
    if not phrase or not meaning or not example:
        return True
    if PLACEHOLDER_MEANING_PATTERN.search(meaning):
        return True
    if VULGAR_NOTE_PATTERN.search(note) or VULGAR_PHRASE_PATTERN.search(phrase):
        return True
    return False


def _pick_first_present(row: Mapping[str, str | None], candidates: Sequence[str]) -> str:
    for key in candidates:
        value = row.get(key)
        if value is not None:
            return clean_whitespace(value)
    return ""


def normalize_region(raw_region: str) -> str | None:
    """Normalize a raw region alias to 'nl' or 'be', or return None if unrecognized."""
    cleaned = clean_whitespace(raw_region).lower()
    if not cleaned:
        return None
    return REGION_ALIASES.get(cleaned)


def infer_region_from_filename(filename: str) -> str | None:
    """Infer 'be' when a source CSV filename indicates Flemish/Belgian phrases."""
    lower = filename.lower()
    if "vlaam" in lower or "belg" in lower:
        return REGION_BE
    return None


def read_source_csv(path: Path) -> list[RawEntry]:
    """Read a heterogeneous Dutch phrase CSV into normalized RawEntry objects."""
    entries: list[RawEntry] = []
    inferred_region = infer_region_from_filename(path.name)
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        headers = {h.strip() for h in (reader.fieldnames or []) if h}

        if "spreekwoord" in headers:
            default_type: str | None = TYPE_PROVERB
        elif "Uitdrukking_of_Gezegde" in headers:
            default_type = None
        elif "phrase" in headers or "tekst" in headers:
            default_type = None
        else:
            raise ValueError(
                f"Unsupported CSV header format in {path.name}: {sorted(headers)}"
            )

        for row_number, raw_row in enumerate(reader, start=2):
            phrase = _pick_first_present(
                raw_row, ("spreekwoord", "Uitdrukking_of_Gezegde", "phrase", "tekst")
            )
            meaning = _pick_first_present(raw_row, ("betekenis", "Definitie", "meaning"))
            example = _pick_first_present(raw_row, ("voorbeeldzin", "Voorbeeldzin", "example"))
            note = _pick_first_present(raw_row, ("opmerking", "Opmerking", "note"))

            raw_type = _pick_first_present(raw_row, ("type", "soort")).lower()
            explicit_type = EN_TO_NL_TYPE.get(raw_type) if raw_type else default_type

            raw_region = _pick_first_present(
                raw_row, ("region", "regio", "herkomst", "Region", "Regio", "Herkomst")
            )
            explicit_region = normalize_region(raw_region) if raw_region else inferred_region

            if not phrase and not meaning and not example:
                continue

            entries.append(
                RawEntry(
                    source_file=path.name,
                    row_number=row_number,
                    phrase=phrase,
                    meaning=meaning,
                    example=example,
                    explicit_type=explicit_type,
                    explicit_region=explicit_region,
                    note=note,
                )
            )
    return entries


def _source_sort_key(path: Path) -> tuple[int, str]:
    """Process Dutch spreekwoorden/uitdrukkingen files before Flemish files so existing typing/region wins duplicates."""
    name = path.name.lower()
    if "vlaam" in name or "belg" in name:
        priority = 2
    elif "spreekwoord" in name:
        priority = 0
    else:
        priority = 1
    return (priority, name)


def load_existing_phrases(path: Path | None) -> list[dict[str, str]]:
    """Load existing published phrases from src/content/phrases.json if present."""
    if path is None or not path.exists():
        return []
    payload = json.loads(path.read_text(encoding="utf-8"))
    phrases = payload.get("phrases", [])
    if not isinstance(phrases, list):
        raise ValueError(f"Expected 'phrases' list in {path}")
    return [p for p in phrases if isinstance(p, dict)]


def build_unified_rows(
    csv_paths: Iterable[Path],
    existing_phrases: Sequence[Mapping[str, str]] = (),
) -> BuildReport:
    """Merge, deduplicate, normalize, and classify rows across all input CSV files."""
    existing_by_key: dict[str, Mapping[str, str]] = {}
    for item in existing_phrases:
        key = normalize_key(str(item.get("text", "")))
        if key:
            existing_by_key[key] = item

    sorted_paths = sorted(csv_paths, key=_source_sort_key)
    seen_keys: set[str] = set()
    rows: list[UnifiedRow] = []

    raw_rows = 0
    duplicate_count = 0
    preserved_existing_count = 0

    for csv_path in sorted_paths:
        for entry in read_source_csv(csv_path):
            raw_rows += 1
            formatted_phrase = ensure_terminal_period(entry.phrase)
            key = normalize_key(formatted_phrase)
            if not key:
                continue

            if key in seen_keys:
                duplicate_count += 1
                continue
            seen_keys.add(key)

            existing = existing_by_key.get(key)
            if existing is not None:
                preserved_existing_count += 1
                row_id = str(existing["id"])
                row_type = EN_TO_NL_TYPE[str(existing["type"]).lower()]
                existing_region = normalize_region(str(existing.get("region", "")))
                row_region = existing_region or entry.explicit_region or REGION_NL
            else:
                row_id = ""
                row_type = (
                    entry.explicit_type
                    if entry.explicit_type is not None
                    else classify_expression_type(formatted_phrase)
                )
                row_region = entry.explicit_region or REGION_NL

            status = (
                "rejected"
                if _is_rejected_entry(formatted_phrase, entry.meaning, entry.example, entry.note)
                else "approved"
            )

            rows.append(
                UnifiedRow(
                    id=row_id,
                    phrase=formatted_phrase,
                    type=row_type,
                    region=row_region,
                    meaning=entry.meaning,
                    example=entry.example,
                    status=status,
                )
            )

    # Carry forward any previously published phrases not present in the raw data/ CSVs
    # so the master CSV is a complete source of truth and no published ID is ever lost.
    for key, existing in existing_by_key.items():
        if key in seen_keys:
            continue
        seen_keys.add(key)
        preserved_existing_count += 1
        existing_region = normalize_region(str(existing.get("region", ""))) or REGION_NL
        rows.append(
            UnifiedRow(
                id=str(existing["id"]),
                phrase=ensure_terminal_period(str(existing["text"])),
                type=EN_TO_NL_TYPE[str(existing["type"]).lower()],
                region=existing_region,
                meaning=clean_whitespace(str(existing["meaning"])),
                example=clean_whitespace(str(existing["example"])),
                status="approved",
            )
        )

    rows.sort(key=lambda r: (0 if r.status == "approved" else 1, normalize_key(r.phrase)))

    counts_by_type = {TYPE_PROVERB: 0, TYPE_SAYING: 0, TYPE_IDIOM: 0}
    approved_count = 0
    rejected_count = 0
    for row in rows:
        if row.status == "approved":
            approved_count += 1
            counts_by_type[row.type] = counts_by_type.get(row.type, 0) + 1
        else:
            rejected_count += 1

    return BuildReport(
        rows=tuple(rows),
        files_read=len(sorted_paths),
        raw_rows=raw_rows,
        approved_count=approved_count,
        rejected_count=rejected_count,
        duplicate_count=duplicate_count,
        preserved_existing_count=preserved_existing_count,
        counts_by_type=counts_by_type,
    )


def write_master_csv(output_path: Path, rows: Sequence[UnifiedRow]) -> None:
    """Write unified rows to a UTF-8 CSV compatible with scripts/import-csv.ts."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(
            handle,
            fieldnames=CSV_FIELDNAMES,
            lineterminator="\n",
        )
        writer.writeheader()
        for row in rows:
            writer.writerow(
                {
                    "id": row.id,
                    "phrase": row.phrase,
                    "type": row.type,
                    "region": row.region,
                    "meaning": row.meaning,
                    "example": row.example,
                    "status": row.status,
                }
            )


def parse_args(argv: Sequence[str] | None = None) -> argparse.Namespace:
    repo_root = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(
        description="Unify data/*.csv files into a single Spreuken master CSV."
    )
    parser.add_argument(
        "--data-dir",
        type=Path,
        default=repo_root / "data",
        help="Directory containing input CSV files (default: data/)",
    )
    parser.add_argument(
        "--existing",
        type=Path,
        default=repo_root / "src" / "content" / "phrases.json",
        help="Existing phrases.json whose published IDs/types are preserved (default: src/content/phrases.json)",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=repo_root / "content" / "phrases.csv",
        help="Output unified CSV path (default: content/phrases.csv)",
    )
    return parser.parse_args(argv)


def main(argv: Sequence[str] | None = None) -> int:
    args = parse_args(argv)
    if not args.data_dir.is_dir():
        print(f"Error: data directory not found: {args.data_dir}", file=sys.stderr)
        return 1

    csv_paths = sorted(args.data_dir.glob("*.csv"))
    if not csv_paths:
        print(f"Error: no CSV files found in {args.data_dir}", file=sys.stderr)
        return 1

    existing = load_existing_phrases(args.existing)
    report = build_unified_rows(csv_paths, existing)
    write_master_csv(args.output, report.rows)

    print(
        f"Built {args.output} from {report.files_read} CSV file(s) ({report.raw_rows} raw rows):"
    )
    print(f"  - approved: {report.approved_count}")
    print(f"      - {TYPE_PROVERB}: {report.counts_by_type[TYPE_PROVERB]}")
    print(f"      - {TYPE_SAYING}: {report.counts_by_type[TYPE_SAYING]}")
    print(f"      - {TYPE_IDIOM}: {report.counts_by_type[TYPE_IDIOM]}")
    print(f"  - rejected (missing/placeholder fields): {report.rejected_count}")
    print(f"  - duplicates removed: {report.duplicate_count}")
    print(f"  - existing published IDs preserved: {report.preserved_existing_count}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
