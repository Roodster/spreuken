import { useState, type ReactElement } from 'react';
import { PhraseCard } from '@/components/FlipCard/PhraseCard';
import { Button } from '@/components/ui/Button';
import type { Phrase } from '@/domain/phrase';
import { nl } from '@/i18n/nl';

const SAMPLE_SHORT: Phrase = {
  id: 'al-doende-leert-men',
  text: 'Al doende leert men',
  type: 'proverb',
  region: 'nl',
  meaning: 'Je leert een vaardigheid het best door het gewoon te doen en fouten te maken.',
  example: 'Ik had nog nooit een muur gestuukt, maar al doende leert men.',
};

const SAMPLE_MEDIUM: Phrase = {
  id: 'de-kat-uit-de-boom-kijken',
  text: 'De kat uit de boom kijken',
  type: 'idiom',
  region: 'nl',
  meaning:
    'Eerst afwachten hoe een situatie zich ontwikkelt voordat je zelf een standpunt inneemt.',
  example: 'Op zijn nieuwe school keek hij eerst de kat uit de boom.',
};

const SAMPLE_LONG: Phrase = {
  id: 'beter-ten-halve-gekeerd-dan-ten-hele-gedwaald',
  text: 'Beter ten halve gekeerd dan ten hele gedwaald op een onbekende weg',
  type: 'saying',
  region: 'be',
  meaning:
    'Het is verstandiger om halverwege van koers te veranderen dan een verkeerde weg helemaal af te maken.',
  example: 'Ik heb mijn studiekeuze herzien: beter ten halve gekeerd dan ten hele gedwaald.',
};

export function CardsSection(): ReactElement {
  const [heroFlipped, setHeroFlipped] = useState(false);
  const [compactMedFlipped, setCompactMedFlipped] = useState(false);
  const [heroLongFlipped, setHeroLongFlipped] = useState(false);
  const [motionKey, setMotionKey] = useState(0);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="t-heading text-text">{nl.design.sections.cards}</h2>
        <Button variant="secondary" onClick={() => setMotionKey((k) => k + 1)}>
          {nl.design.replayMotion}
        </Button>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="flex flex-col items-center gap-2">
          <p className="t-eyebrow">Hero · kort (lg)</p>
          <PhraseCard
            key={motionKey}
            phrase={SAMPLE_SHORT}
            flipped={heroFlipped}
            onFlippedChange={setHeroFlipped}
            size="hero"
            animateEntry
          />
        </div>

        <div className="flex flex-col items-center gap-2">
          <p className="t-eyebrow">Compact · middel (md)</p>
          <PhraseCard
            phrase={SAMPLE_MEDIUM}
            flipped={compactMedFlipped}
            onFlippedChange={setCompactMedFlipped}
            size="compact"
          />
        </div>

        <div className="flex flex-col items-center gap-2">
          <p className="t-eyebrow">Hero · lang (sm)</p>
          <PhraseCard
            phrase={SAMPLE_LONG}
            flipped={heroLongFlipped}
            onFlippedChange={setHeroLongFlipped}
            size="hero"
          />
        </div>
      </div>
    </section>
  );
}
