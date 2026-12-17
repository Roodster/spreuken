import { describe, expect, it } from 'vitest';
import { makePhrase } from '../../src/test/factories';
import { rowsToPhrases, type CsvRow } from './importRows';

describe('rowsToPhrases', () => {
  it('filters to approved rows, accepts Dutch and English types, and sorts by id', () => {
    const existing = [
      makePhrase({
        id: 'bestaande-spreuk',
        text: 'Bestaande spreuk',
        type: 'proverb',
      }),
    ];
    const rows: CsvRow[] = [
      {
        id: '',
        phrase: 'Zo gezond als een vis',
        type: 'gezegde',
        meaning: 'Heel erg gezond en fit zijn.',
        example: 'Na zijn herstel voelt hij zich weer zo gezond als een vis.',
        status: 'approved',
      },
      {
        id: '',
        phrase: 'Een schot in de roos',
        type: 'uitdrukking',
        meaning: 'Precies de juiste keuze of opmerking maken.',
        example: 'Haar voorstel was meteen een schot in de roos.',
        status: 'approved',
      },
      {
        id: '',
        phrase: 'Concept spreuk nog niet klaar',
        type: 'spreekwoord',
        meaning: 'Deze mag nog niet worden meegenomen.',
        example: 'Deze conceptzin wordt overgeslagen bij import.',
        status: 'draft',
      },
    ];

    const result = rowsToPhrases(rows, existing);

    expect(result.errors).toEqual([]);
    expect(result.importedCount).toBe(2);
    expect(result.addedCount).toBe(2);
    expect(result.updatedCount).toBe(0);
    expect(result.skippedCount).toBe(1);
    expect(result.phrases.map((p) => p.id)).toEqual([
      'bestaande-spreuk',
      'een-schot-in-de-roos',
      'zo-gezond-als-een-vis',
    ]);
    expect(result.phrases.find((p) => p.id === 'een-schot-in-de-roos')?.type).toBe('idiom');
    expect(result.phrases.find((p) => p.id === 'zo-gezond-als-een-vis')?.type).toBe('saying');
  });

  it('reuses existing id when normalized text matches and omits id column', () => {
    const existing = [
      makePhrase({
        id: 'custom-legacy-id',
        text: 'Één café aan zee',
        type: 'saying',
        meaning: 'Oude betekenis van minstens tien tekens.',
        example: 'Oude voorbeeldzin van minstens tien tekens.',
      }),
    ];
    const rows: CsvRow[] = [
      {
        phrase: 'een cafe aan zee',
        type: 'saying',
        meaning: 'Nieuwe verbeterde betekenis van de uitdrukking.',
        example: 'Nieuwe voorbeeldzin met een cafe aan zee.',
        status: 'approved',
      },
    ];

    const result = rowsToPhrases(rows, existing);

    expect(result.errors).toEqual([]);
    expect(result.updatedCount).toBe(1);
    expect(result.addedCount).toBe(0);
    expect(result.phrases).toHaveLength(1);
    expect(result.phrases[0]?.id).toBe('custom-legacy-id');
    expect(result.phrases[0]?.meaning).toBe('Nieuwe verbeterde betekenis van de uitdrukking.');
  });

  it('uses explicit id column when provided for a new phrase', () => {
    const rows: CsvRow[] = [
      {
        id: 'handmatig-gekozen-id',
        phrase: 'Oost west, thuis best',
        type: 'spreekwoord',
        meaning: 'Het is nergens zo fijn als thuis zijn.',
        example: 'Na drie weken vakantie dacht ik: oost west, thuis best.',
        status: 'approved',
      },
    ];

    const result = rowsToPhrases(rows, []);

    expect(result.errors).toEqual([]);
    expect(result.phrases[0]?.id).toBe('handmatig-gekozen-id');
    expect(result.phrases[0]?.type).toBe('proverb');
  });

  it('refuses to change the id of an existing phrase', () => {
    const existing = [
      makePhrase({
        id: 'oost-west-thuis-best',
        text: 'Oost west, thuis best',
      }),
    ];
    const rows: CsvRow[] = [
      {
        id: 'ander-id',
        phrase: 'Oost west, thuis best',
        type: 'proverb',
        meaning: 'Het is nergens zo fijn als thuis zijn.',
        example: 'Na de reis zei hij: oost west, thuis best.',
        status: 'approved',
      },
    ];

    const result = rowsToPhrases(rows, existing);

    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]?.message).toContain('Cannot change id of existing phrase');
  });

  it('appends -2, -3 on slug collision with different phrases', () => {
    const existing = [
      makePhrase({
        id: 'het-is-mooi',
        text: 'Het is mooi!',
      }),
    ];
    const rows: CsvRow[] = [
      {
        phrase: 'Het is mooi?',
        type: 'saying',
        meaning: 'Een tweede variant met een andere interpunctie.',
        example: 'Hij vroeg verbaasd: het is mooi?',
        status: 'approved',
      },
      {
        phrase: "Het 'is' mooi",
        type: 'saying',
        meaning: 'Een derde variant die dezelfde basis-slug krijgt.',
        example: "Ze zei met nadruk: het 'is' mooi.",
        status: 'approved',
      },
    ];

    const result = rowsToPhrases(rows, existing);

    expect(result.errors).toEqual([]);
    expect(result.phrases.map((p) => p.id)).toEqual([
      'het-is-mooi',
      'het-is-mooi-2',
      'het-is-mooi-3',
    ]);
  });

  it('reports all malformed rows without throwing', () => {
    const rows: CsvRow[] = [
      {
        phrase: 'Ongeldig type voorbeeld',
        type: 'gedicht',
        meaning: 'Een voldoende lange betekenis voor deze test.',
        example: 'Een voldoende lange voorbeeldzin voor deze test.',
        status: 'approved',
      },
      {
        phrase: 'Te korte velden',
        type: 'proverb',
        meaning: 'Kort',
        example: 'Kort',
        status: 'approved',
      },
      {
        phrase: '!!!',
        type: 'saying',
        meaning: 'Een voldoende lange betekenis voor deze test.',
        example: 'Een voldoende lange voorbeeldzin voor deze test.',
        status: 'approved',
      },
      {
        id: 'dup-id',
        phrase: 'Eerste met dup id',
        type: 'idiom',
        meaning: 'Een voldoende lange betekenis voor deze test.',
        example: 'Een voldoende lange voorbeeldzin voor deze test.',
        status: 'approved',
      },
      {
        id: 'dup-id',
        phrase: 'Tweede met dup id',
        type: 'idiom',
        meaning: 'Een voldoende lange betekenis voor deze test.',
        example: 'Een voldoende lange voorbeeldzin voor deze test.',
        status: 'approved',
      },
    ];

    const result = rowsToPhrases(rows, []);

    expect(result.errors.length).toBeGreaterThanOrEqual(5);
    expect(result.errors.some((e) => e.rowNumber === 2 && e.message.includes('Invalid type'))).toBe(
      true,
    );
    expect(result.errors.some((e) => e.rowNumber === 3 && e.message.includes('meaning'))).toBe(
      true,
    );
    expect(result.errors.some((e) => e.rowNumber === 4 && e.message.includes('slug'))).toBe(true);
    expect(
      result.errors.some((e) => e.rowNumber === 6 && e.message.includes('Duplicate phrase id')),
    ).toBe(true);
  });

  it('handles missing optional columns and reports file-level duplicate normalized text', () => {
    const missingFields = rowsToPhrases(
      [{ status: undefined }, { status: 'approved' }, { status: 'approved', type: 'proverb' }],
      [],
    );
    expect(missingFields.skippedCount).toBe(1);
    expect(missingFields.errors.length).toBeGreaterThanOrEqual(2);

    const dupText = rowsToPhrases(
      [
        {
          id: 'een-id',
          phrase: 'Één café aan zee',
          type: 'saying',
          meaning: 'Een voldoende lange betekenis voor deze eerste test.',
          example: 'Een voldoende lange voorbeeldzin voor deze eerste test.',
          status: 'approved',
        },
        {
          id: 'twee-id',
          phrase: 'een   cafe aan zee',
          type: 'saying',
          meaning: 'Een voldoende lange betekenis voor deze tweede test.',
          example: 'Een voldoende lange voorbeeldzin voor deze tweede test.',
          status: 'approved',
        },
      ],
      [],
    );
    expect(
      dupText.errors.some((e) => e.message.includes('Cannot change id of existing phrase')),
    ).toBe(true);

    const corruptExisting = rowsToPhrases(
      [],
      [
        makePhrase({ id: 'first-id', text: 'Één spreuk' }),
        makePhrase({ id: 'second-id', text: 'een spreuk' }),
      ],
    );
    expect(
      corruptExisting.errors.some((e) => e.message.includes('Duplicate normalized phrase text')),
    ).toBe(true);
  });

  it('maps Dutch/Belgian/English region aliases, preserves existing region when omitted, defaults new rows to nl, and reports invalid regions', () => {
    const existing = [
      makePhrase({
        id: 'goesting-is-koop',
        text: 'Goesting is koop.',
        type: 'proverb',
        region: 'be',
      }),
    ];

    const rows: CsvRow[] = [
      {
        phrase: 'Goesting is koop.',
        type: 'proverb',
        meaning: 'Als je iets echt graag wilt, betaal je er graag voor.',
        example: 'Die fiets was duur, maar goesting is koop.',
        status: 'approved',
      },
      {
        phrase: 'Op een boogscheut.',
        type: 'gezegde',
        region: 'Vlaams',
        meaning: 'Heel dichtbij, op zeer korte afstand.',
        example: 'Het station ligt op een boogscheut van ons huis.',
        status: 'approved',
      },
      {
        phrase: 'Buiten categorie.',
        type: 'gezegde',
        region: 'België',
        meaning: 'Van uitzonderlijke kwaliteit en niveau.',
        example: 'Haar optreden gisteravond was werkelijk buiten categorie.',
        status: 'approved',
      },
      {
        phrase: 'De kat uit de boom kijken.',
        type: 'uitdrukking',
        region: 'Nederlands',
        meaning: 'Eerst rustig afwachten hoe iets zich ontwikkelt.',
        example: 'Op zijn nieuwe werk keek hij eerst de kat uit de boom.',
        status: 'approved',
      },
      {
        phrase: 'Nieuwe spreuk zonder regio.',
        type: 'spreekwoord',
        meaning: 'Standaard krijgt een nieuwe rij de regio nl.',
        example: 'Zonder regio-kolom wordt de regio standaard nl.',
        status: 'approved',
      },
      {
        phrase: 'Ongeldige regio spreuk.',
        type: 'spreekwoord',
        region: 'Frans',
        meaning: 'Deze rij heeft een onbekende herkomst.',
        example: 'Deze rij moet worden overgeslagen met een foutmelding.',
        status: 'approved',
      },
    ];

    const result = rowsToPhrases(rows, existing);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]?.rowNumber).toBe(7);
    expect(result.errors[0]?.message).toContain('Invalid region');

    const byId = new Map(result.phrases.map((p) => [p.id, p]));
    expect(byId.get('goesting-is-koop')?.region).toBe('be');
    expect(byId.get('op-een-boogscheut')?.region).toBe('be');
    expect(byId.get('buiten-categorie')?.region).toBe('be');
    expect(byId.get('de-kat-uit-de-boom-kijken')?.region).toBe('nl');
    expect(byId.get('nieuwe-spreuk-zonder-regio')?.region).toBe('nl');
  });
});
