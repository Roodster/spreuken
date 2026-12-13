import type { CSSProperties, ReactElement } from 'react';
import { Surface } from '@/components/ui/Surface';
import { nl } from '@/i18n/nl';
import { getSwatchTokens } from './contrastUtils';

const RADII_STEPS = [
  { label: 'sm · 6 px', className: 'rounded-sm' },
  { label: 'md · 10 px', className: 'rounded-md' },
  { label: 'lg · 16 px', className: 'rounded-lg' },
  { label: 'card · 20 px', className: 'rounded-card' },
  { label: 'pill · 9999 px', className: 'rounded-pill' },
] as const;

const SWATCHES = getSwatchTokens();

export function TokenSwatchesSection(): ReactElement {
  return (
    <>
      <section className="flex flex-col gap-4">
        <h2 className="t-heading text-text">{nl.design.sections.colours}</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SWATCHES.map((swatch) => {
            const varStyle = { '--swatch-color': `var(--${swatch.name})` } as CSSProperties;
            return (
              <Surface
                key={swatch.name}
                variant="elevated"
                className="flex items-center gap-3 p-3.5"
              >
                <span
                  aria-hidden="true"
                  className="border-border-strong/50 size-10 shrink-0 rounded-sm border bg-(--swatch-color)"
                  style={varStyle}
                />
                <div className="min-w-0 flex-1">
                  <p className="t-ui text-text truncate font-medium">--{swatch.name}</p>
                  <p className="t-ui-sm text-text-muted tabular-nums">
                    L: {swatch.light} ({swatch.lightContrast.toFixed(1)}:1) · D: {swatch.dark} (
                    {swatch.darkContrast.toFixed(1)}:1)
                  </p>
                  <p className="t-ui-sm text-text-muted">vs --{swatch.pairedBg}</p>
                </div>
              </Surface>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="t-heading text-text">{nl.design.sections.typography}</h2>
        <Surface variant="elevated" className="rounded-card flex flex-col gap-5 p-6">
          <div>
            <p className="t-eyebrow">t-display · Newsreader Variable 500</p>
            <p className="t-display text-text mt-1">
              Beter ten halve gekeerd dan ten hele gedwaald — één geïnspireerde spreuk
            </p>
          </div>
          <div>
            <p className="t-eyebrow">t-title · Inter Variable 600</p>
            <p className="t-title text-text mt-1">Aansprakelijkheidsverzekeringsmaatschappij</p>
          </div>
          <div>
            <p className="t-eyebrow">t-heading · Inter Variable 600</p>
            <p className="t-heading text-text mt-1">
              Wie niet waagt, die niet wint — met Nederlandse diakritische tekens: ë ï é è ü ö
            </p>
          </div>
          <div>
            <p className="t-eyebrow">t-reading · Newsreader Variable 400 (70 tekens)</p>
            <p className="t-reading text-text mt-1">
              Als de nood het hoogst is, is de redding het meest nabij voor iedereen.
            </p>
          </div>
          <div>
            <p className="t-eyebrow">t-eyebrow · Inter Variable 600 uppercase</p>
            <p className="t-eyebrow mt-1">Spreekwoord · Gezegde · Uitdrukking</p>
          </div>
          <div>
            <p className="t-eyebrow">t-ui &amp; t-ui-sm · Inter Variable</p>
            <p className="t-ui text-text mt-1">
              Bedieningselementen en formulieren gebruiken Inter voor heldere leesbaarheid.
            </p>
            <p className="t-ui-sm text-text-muted mt-1">Tablabels en metadata · minimaal 12 px</p>
          </div>
        </Surface>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-3">
          <h2 className="t-heading text-text">{nl.design.sections.radii}</h2>
          <Surface variant="elevated" className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3">
            {RADII_STEPS.map((step) => (
              <div
                key={step.label}
                className={`${step.className} border-border-strong/50 bg-surface-sub flex h-16 items-center justify-center border px-3 text-center`}
              >
                <span className="t-ui-sm text-text-muted">{step.label}</span>
              </div>
            ))}
          </Surface>
        </div>

        <div className="flex flex-col gap-3">
          <h2 className="t-heading text-text">{nl.design.sections.elevation}</h2>
          <div className="grid grid-cols-3 gap-4">
            <div className="border-border bg-surface shadow-elev-sm rounded-lg border p-4">
              <p className="t-eyebrow">elev-sm</p>
            </div>
            <div className="border-border bg-surface shadow-elev-md rounded-lg border p-4">
              <p className="t-eyebrow">elev-md</p>
            </div>
            <div className="border-border bg-surface shadow-elev-lg rounded-lg border p-4">
              <p className="t-eyebrow">elev-lg</p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
