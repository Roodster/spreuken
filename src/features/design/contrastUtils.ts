import tokensCss from '@/styles/tokens.css?raw';

export interface SwatchToken {
  readonly name: string;
  readonly light: string;
  readonly dark: string;
  readonly pairedBg: string;
  readonly lightContrast: number;
  readonly darkContrast: number;
}

const PAIRED_BACKGROUNDS: Readonly<Record<string, string>> = {
  'c-bg': 'c-text',
  'c-surface': 'c-text',
  'c-surface-sub': 'c-text',
  'c-border': 'c-bg',
  'c-border-strong': 'c-bg',
  'c-text': 'c-bg',
  'c-text-muted': 'c-bg',
  'c-accent': 'c-bg',
  'c-accent-hover': 'c-on-accent',
  'c-accent-pressed': 'c-on-accent',
  'c-on-accent': 'c-accent',
  'c-accent-soft': 'c-accent',
  'c-warm': 'c-bg',
  'c-success': 'c-bg',
  'c-danger': 'c-bg',
  'c-card-back': 'c-card-back-text',
  'c-card-back-text': 'c-card-back',
  'c-card-back-muted': 'c-card-back',
};

function toLinear(byte: number): number {
  const srgb = byte / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const r = Number.parseInt(hex.slice(1, 3), 16);
  const g = Number.parseInt(hex.slice(3, 5), 16);
  const b = Number.parseInt(hex.slice(5, 7), 16);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(hexA: string, hexB: string): number {
  const a = luminance(hexA);
  const b = luminance(hexB);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/**
 * Parses Helder colour tokens from tokens.css and computes light/dark WCAG contrast ratios.
 */
export function getSwatchTokens(): readonly SwatchToken[] {
  const raw = new Map<string, { readonly light: string; readonly dark: string }>();
  const pattern = /--(c-[a-z-]+):\s*light-dark\(\s*(#[0-9a-fA-F]{6})\s*,\s*(#[0-9a-fA-F]{6})\s*\)/g;
  let match: RegExpExecArray | null = pattern.exec(tokensCss);

  while (match !== null) {
    const name = match[1];
    const light = match[2];
    const dark = match[3];
    if (name && light && dark) {
      raw.set(name, { light, dark });
    }
    match = pattern.exec(tokensCss);
  }

  const swatches: SwatchToken[] = [];
  for (const [name, pair] of raw.entries()) {
    const pairedBg = PAIRED_BACKGROUNDS[name] ?? 'c-bg';
    const bgPair = raw.get(pairedBg) ?? pair;
    swatches.push({
      name,
      light: pair.light,
      dark: pair.dark,
      pairedBg,
      lightContrast: contrastRatio(pair.light, bgPair.light),
      darkContrast: contrastRatio(pair.dark, bgPair.dark),
    });
  }

  return swatches;
}
