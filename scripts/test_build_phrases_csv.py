"""Unit tests for scripts/build_phrases_csv.py."""

from __future__ import annotations

import csv
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from build_phrases_csv import (
    REGION_BE,
    REGION_NL,
    TYPE_IDIOM,
    TYPE_PROVERB,
    TYPE_SAYING,
    build_unified_rows,
    classify_expression_type,
    ensure_terminal_period,
    normalize_key,
    normalize_region,
    write_master_csv,
)


class BuildPhrasesCsvTests(unittest.TestCase):
    def test_ensure_terminal_period_preserves_question_exclamation_and_ellipsis(self) -> None:
        self.assertEqual(ensure_terminal_period("De aanhouder wint"), "De aanhouder wint.")
        self.assertEqual(ensure_terminal_period("De aanhouder wint."), "De aanhouder wint.")
        self.assertEqual(ensure_terminal_period("Is de paus katholiek?"), "Is de paus katholiek?")
        self.assertEqual(ensure_terminal_period("À propos!"), "À propos!")
        self.assertEqual(
            ensure_terminal_period("De Hebreeërs bouwden het …"),
            "De Hebreeërs bouwden het …",
        )

    def test_normalize_key_is_case_diacritic_and_punctuation_insensitive(self) -> None:
        self.assertEqual(
            normalize_key("Beter ten halve gekeerd, dan ten hele gedwaald."),
            normalize_key("Beter ten halve gekeerd dan ten hele gedwaald"),
        )
        self.assertEqual(normalize_key("Op díe fiets."), normalize_key("op die fiets"))

    def test_classify_expression_type_distinguishes_idioms_and_sayings(self) -> None:
        self.assertEqual(classify_expression_type("Altijd op hetzelfde aambeeld slaan."), TYPE_IDIOM)
        self.assertEqual(classify_expression_type("Gauw aangebrand zijn."), TYPE_IDIOM)
        self.assertEqual(classify_expression_type("Weten waar Abraham de mosterd haalt."), TYPE_IDIOM)
        self.assertEqual(classify_expression_type("Voor paal/schut staan."), TYPE_IDIOM)
        self.assertEqual(classify_expression_type("Als een nachtkaars uitgaan."), TYPE_IDIOM)
        self.assertEqual(classify_expression_type("Als de kat om de hete brij (draaien)."), TYPE_IDIOM)
        self.assertEqual(classify_expression_type("Van A tot Z."), TYPE_SAYING)
        self.assertEqual(classify_expression_type("Een nieuwsgierig aagje."), TYPE_SAYING)
        self.assertEqual(classify_expression_type("Met de benenwagen."), TYPE_SAYING)
        self.assertEqual(classify_expression_type("Aap wat heb je mooie jongen."), TYPE_SAYING)
        self.assertEqual(classify_expression_type("Zo gek als een deur."), TYPE_SAYING)

    def test_build_unified_rows_merges_formats_deduplicates_rejects_and_preserves_ids(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            spreekwoorden = tmp_path / "nederlandse_spreekwoorden.csv"
            uitdrukkingen = tmp_path / "uitdrukkingen_A-E.csv"

            # UTF-8 with BOM + CRLF on spreekwoorden
            spreekwoorden.write_text(
                "\ufeffnr,pagina_wikipedia,steekwoord,spreekwoord,betekenis,bron_betekenis,voorbeeldzin,opmerking\r\n"
                '1,A-E,a,"Wie A zegt, moet ook B zeggen.","Als je begint, maak het af.",Wiki,"Begin je eraan, maak het af.",\r\n'
                '2,A-E,b,"Een goed begin is het halve werk.","Goed starten helpt enorm.",Wiki,"Met een goed plan win je tijd.",\r\n'
                '3,A-E,c,"Verouderde spreuk.","(Betekenis niet beschikbaar in de opgehaalde bron.)",Wiki,"",Geen voorbeeldzin\r\n',
                encoding="utf-8",
            )

            uitdrukkingen.write_text(
                "Categorie,Steekwoord,Uitdrukking_of_Gezegde,Definitie,Voorbeeldzin\n"
                'A-E,begin,"Een goed begin is het halve werk.","Duplicaat uit tweede bestand.","Wordt overgeslagen."\n'
                'A-E,a,Van A tot Z,Van het begin tot het einde.,"Ik las het boek van A tot Z."\n'
                'A-E,kat,De kat uit de boom kijken.,Eerst afwachten hoe het loopt.,"Hij keek eerst de kat uit de boom."\n',
                encoding="utf-8",
            )

            existing = [
                {
                    "id": "de-kat-uit-de-boom-kijken",
                    "text": "De kat uit de boom kijken",
                    "type": "idiom",
                    "meaning": "Oude betekenis.",
                    "example": "Oud voorbeeld.",
                },
                {
                    "id": "al-doende-leert-men",
                    "text": "Al doende leert men",
                    "type": "proverb",
                    "meaning": "Je leert door het gewoon te doen.",
                    "example": "Ik had het nog nooit gedaan, maar al doende leert men.",
                },
            ]

            report = build_unified_rows([uitdrukkingen, spreekwoorden], existing)

            self.assertEqual(report.files_read, 2)
            self.assertEqual(report.raw_rows, 6)
            self.assertEqual(report.duplicate_count, 1)
            self.assertEqual(report.approved_count, 5)
            self.assertEqual(report.rejected_count, 1)
            self.assertEqual(report.preserved_existing_count, 2)

            by_phrase = {row.phrase: row for row in report.rows}
            # Duplicate kept proverb version
            self.assertEqual(by_phrase["Een goed begin is het halve werk."].type, TYPE_PROVERB)
            # Existing ID preserved and trailing period ensured
            self.assertEqual(by_phrase["De kat uit de boom kijken."].id, "de-kat-uit-de-boom-kijken")
            self.assertEqual(by_phrase["Al doende leert men."].id, "al-doende-leert-men")
            # Missing example marked rejected
            self.assertEqual(by_phrase["Verouderde spreuk."].status, "rejected")
            # Saying classified properly & period added
            self.assertEqual(by_phrase["Van A tot Z."].type, TYPE_SAYING)

            # Output CSV round-trip
            out_csv = tmp_path / "phrases.csv"
            write_master_csv(out_csv, report.rows)
            with out_csv.open("r", encoding="utf-8", newline="") as handle:
                parsed = list(csv.DictReader(handle))
            self.assertEqual(len(parsed), 6)
            self.assertEqual(parsed[0]["status"], "approved")
            self.assertEqual(parsed[0]["region"], REGION_NL)
            self.assertEqual(parsed[-1]["status"], "rejected")

    def test_region_resolution_supports_columns_filename_inference_and_existing_preservation(self) -> None:
        self.assertEqual(normalize_region("Vlaams"), REGION_BE)
        self.assertEqual(normalize_region("België"), REGION_BE)
        self.assertEqual(normalize_region("Nederlands"), REGION_NL)
        self.assertIsNone(normalize_region("Frans"))

        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            vlaams_csv = tmp_path / "vlaamse_uitdrukkingen.csv"
            explicit_csv = tmp_path / "gemengd.csv"

            vlaams_csv.write_text(
                "phrase,type,meaning,example\n"
                '"Goesting is koop.",spreekwoord,"Wie ergens zin in heeft, betaalt ervoor.","Goesting is koop zei ze."\n',
                encoding="utf-8",
            )
            explicit_csv.write_text(
                "phrase,type,herkomst,meaning,example\n"
                '"Op een boogscheut.",gezegde,Vlaams,"Heel dichtbij.","Het station ligt op een boogscheut."\n'
                '"Oost west, thuis best.",spreekwoord,Nederlands,"Thuis is het fijnst.","Na vakantie zeg ik oost west, thuis best."\n',
                encoding="utf-8",
            )

            existing = [
                {
                    "id": "buiten-categorie",
                    "text": "Buiten categorie.",
                    "type": "saying",
                    "region": "be",
                    "meaning": "Van uitzonderlijke kwaliteit.",
                    "example": "Haar spel was werkelijk buiten categorie.",
                }
            ]

            report = build_unified_rows([vlaams_csv, explicit_csv], existing)
            by_phrase = {row.phrase: row for row in report.rows}

            self.assertEqual(by_phrase["Goesting is koop."].region, REGION_BE)
            self.assertEqual(by_phrase["Op een boogscheut."].region, REGION_BE)
            self.assertEqual(by_phrase["Oost west, thuis best."].region, REGION_NL)
            self.assertEqual(by_phrase["Buiten categorie."].region, REGION_BE)

    def test_tekst_header_and_vulgar_filtering_preserve_existing_region(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            vlaams_csv = tmp_path / "vlaamse_uitdrukkingen_gezegden_spreekwoorden.csv"
            vlaams_csv.write_text(
                "nr,soort,tekst,betekenis,bron_tekst,bron_betekenis,voorbeeldzin,opmerking\n"
                '1,uitdrukking,"Iets door de vingers zien","Het niet zo nauw nemen.","Bron","Bron","Ik zie het door de vingers.",\n'
                '2,uitdrukking,"Op de wereld schijten","Alles verachten.","Bron","Bron","Hij trekt zich niets aan.",Vulgair taalgebruik in de bron\n'
                '3,uitdrukking,"Daar komen vodden van","Dat geeft problemen.","Bron","Bron","Daar komen vodden van.",\n',
                encoding="utf-8",
            )

            existing = [
                {
                    "id": "iets-door-de-vingers-zien",
                    "text": "Iets door de vingers zien.",
                    "type": "idiom",
                    "region": "nl",
                    "meaning": "Oude betekenis.",
                    "example": "Oud voorbeeld.",
                }
            ]

            report = build_unified_rows([vlaams_csv], existing)
            by_phrase = {row.phrase: row for row in report.rows}

            self.assertEqual(by_phrase["Iets door de vingers zien."].region, REGION_NL)
            self.assertEqual(by_phrase["Op de wereld schijten."].status, "rejected")
            self.assertEqual(by_phrase["Daar komen vodden van."].region, REGION_BE)
            self.assertEqual(by_phrase["Daar komen vodden van."].status, "approved")


if __name__ == "__main__":
    unittest.main()
