import type { CSSProperties, ReactElement } from 'react';
import { Surface } from '@/components/ui/Surface';
import { nl } from '@/i18n/nl';
import { getSwatchTokens } from './contrastUtils';

const SPACING_STEPS = [
  { token: 'f1', label: 'f1 · 5 px', widthClass: 'w-f1' },
  { token: 'f2', label: 'f2 · 8 px', widthClass: 'w-f2' },
  { token: 'f3', label: 'f3 · 13 px', widthClass: 'w-f3' },
  { token: 'f4', label: 'f4 · 21 px', widthClass: 'w-f4' },
  { token: 'f5', label: 'f5 · 34 px', widthClass: 'w-f5' },
  { token: 'f6', label: 'f6 · 55 px', widthClass: 'w-f6' },
  { token: 'f7', label: 'f7 · 89 px', widthClass: 'w-f7' },
] as const;

const SWATCHES = getSwatchTokens();

export function TokenSwatchesSection(): ReactElement {
  return (
    <>
      <section className="gap-f4 flex flex-col">
        <h2 className="t-heading text-ink">{nl.design.sections.colours}</h2>
        <div className="gap-f3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {SWATCHES.map((swatch) => {
            const varStyle = { '--swatch-color': `var(--${swatch.name})` } as CSSProperties;
            return (
              <Surface key={swatch.name} variant="raised" className="gap-f3 p-f3 flex items-center">
                <span
                  aria-hidden="true"
                  className="rounded-chip border-edge size-11 shrink-0 border bg-(--swatch-color)"
                  style={varStyle}
                />
                <div className="min-w-0 flex-1">
                  <p className="t-ui text-ink truncate font-semibold">--{swatch.name}</p>
                  <p className="t-ui-sm text-ink-muted">
                    L: {swatch.light} ({swatch.lightContrast.toFixed(1)}:1) · D: {swatch.dark} (
                    {swatch.darkContrast.toFixed(1)}:1)
                  </p>
                  <p className="t-ui-sm text-ink-muted">vs --{swatch.pairedBg}</p>
                </div>
              </Surface>
            );
          })}
        </div>
      </section>

      <section className="gap-f4 flex flex-col">
        <h2 className="t-heading text-ink">{nl.design.sections.typography}</h2>
        <Surface variant="raised" className="gap-f4 p-f5 flex flex-col">
          <div>
            <p className="t-inscription">t-display · Cormorant Garamond 500</p>
            <p className="t-display incised mt-f1 text-ink">
              Beter ten halve gekeerd dan ten hele gedwaald — één geïnspireerde spreuk
            </p>
          </div>
          <div>
            <p className="t-inscription">t-title · Cormorant Garamond 600</p>
            <p className="t-title mt-f1 text-ink">Aansprakelijkheidsverzekeringsmaatschappij</p>
          </div>
          <div>
            <p className="t-inscription">t-heading · Cormorant Garamond 600</p>
            <p className="t-heading mt-f1 text-ink">
              Wie niet waagt, die niet wint — met alle Nederlandse diakritische tekens: ë ï é è ü ö
            </p>
          </div>
          <div>
            <p className="t-inscription">t-reading · Cormorant Garamond 500 (70 tekens)</p>
            <p className="t-reading mt-f1 text-ink">
              Als de nood het hoogst is, is de redding het meest nabij voor iedereen.
            </p>
          </div>
          <div>
            <p className="t-inscription">t-inscription · Cinzel 500 uppercase</p>
            <p className="t-inscription mt-f1">Spreekwoord · Gezegde · Uitdrukking</p>
          </div>
          <div>
            <p className="t-inscription">t-ui &amp; t-ui-sm · Inter</p>
            <p className="t-ui mt-f1 text-ink">
              Bedieningselementen en formulieren gebruiken Inter voor heldere leesbaarheid.
            </p>
            <p className="t-ui-sm mt-f1 text-ink-muted">Tablabels en metadata · minimaal 12 px</p>
          </div>
        </Surface>
      </section>

      <section className="gap-f5 grid grid-cols-1 lg:grid-cols-2">
        <div className="gap-f3 flex flex-col">
          <h2 className="t-heading text-ink">{nl.design.sections.spacing}</h2>
          <Surface variant="raised" className="gap-f3 p-f4 flex flex-col">
            {SPACING_STEPS.map((step) => (
              <div key={step.token} className="gap-f3 flex items-center">
                <span className="t-ui-sm text-ink-muted w-20">{step.label}</span>
                <span className={`${step.widthClass} rounded-chip bg-lapis h-3`} />
              </div>
            ))}
          </Surface>
        </div>

        <div className="gap-f3 flex flex-col">
          <h2 className="t-heading text-ink">{nl.design.sections.elevation}</h2>
          <div className="gap-f4 grid grid-cols-2">
            <div className="relief-sm rounded-stone bg-marble-raised p-f4">
              <p className="t-inscription">relief-sm</p>
            </div>
            <div className="relief-md rounded-stone bg-marble-raised p-f4">
              <p className="t-inscription">relief-md</p>
            </div>
            <div className="relief-lg rounded-stone bg-marble-raised p-f4">
              <p className="t-inscription">relief-lg</p>
            </div>
            <div className="recess rounded-stone bg-marble-sunken p-f4">
              <p className="t-inscription">recess</p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
