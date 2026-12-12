import { useState, type ReactElement } from 'react';
import { PhraseCard } from '@/components/FlipCard/PhraseCard';
import { Button } from '@/components/ui/Button';
import type { Phrase } from '@/domain/phrase';
import { nl } from '@/i18n/nl';

const SAMPLE_SHORT: Phrase = {
  id: 'al-doende-leert-men',
  text: 'Al doende leert men',
  type: 'proverb',
  meaning: 'Je leert een vaardigheid het best door het gewoon te doen en fouten te maken.',
  example: 'Ik had nog nooit een muur gestuukt, maar al doende leert men.',
};

const SAMPLE_MEDIUM: Phrase = {
  id: 'de-kat-uit-de-boom-kijken',
  text: 'De kat uit de boom kijken',
  type: 'idiom',
  meaning:
    'Eerst afwachten hoe een situatie zich ontwikkelt voordat je zelf een standpunt inneemt.',
  example: 'Op zijn nieuwe school keek hij eerst de kat uit de boom.',
};

const SAMPLE_LONG: Phrase = {
  id: 'beter-ten-halve-gekeerd-dan-ten-hele-gedwaald',
  text: 'Beter ten halve gekeerd dan ten hele gedwaald op een onbekende weg',
  type: 'saying',
  meaning:
    'Het is verstandiger om halverwege van koers te veranderen dan een verkeerde weg helemaal af te maken.',
  example: 'Ik heb mijn studiekeuze herzien: beter ten halve gekeerd dan ten hele gedwaald.',
};

export function CardsSection(): ReactElement {
  const [archFlipped, setArchFlipped] = useState(false);
  const [blockMedFlipped, setBlockMedFlipped] = useState(false);
  const [blockLongFlipped, setBlockLongFlipped] = useState(false);
  const [motionKey, setMotionKey] = useState(0);

  return (
    <section className="gap-f4 flex flex-col">
      <div className="gap-f3 flex flex-wrap items-center justify-between">
        <h2 className="t-heading text-ink">{nl.design.sections.cards}</h2>
        <Button variant="secondary" onClick={() => setMotionKey((k) => k + 1)}>
          {nl.design.replayMotion}
        </Button>
      </div>

      <div className="gap-f5 grid grid-cols-1 items-start lg:grid-cols-3">
        <div className="gap-f2 flex flex-col items-center">
          <p className="t-inscription">Arch · kort (lg)</p>
          <PhraseCard
            key={motionKey}
            phrase={SAMPLE_SHORT}
            flipped={archFlipped}
            onFlippedChange={setArchFlipped}
            shape="arch"
            animateEntry
          />
        </div>

        <div className="gap-f2 flex flex-col items-center">
          <p className="t-inscription">Block · middel (md)</p>
          <PhraseCard
            phrase={SAMPLE_MEDIUM}
            flipped={blockMedFlipped}
            onFlippedChange={setBlockMedFlipped}
            shape="block"
          />
        </div>

        <div className="gap-f2 flex flex-col items-center">
          <p className="t-inscription">Arch · lang (sm)</p>
          <PhraseCard
            phrase={SAMPLE_LONG}
            flipped={blockLongFlipped}
            onFlippedChange={setBlockLongFlipped}
            shape="arch"
          />
        </div>
      </div>
    </section>
  );
}
