import { describe, expect, it } from 'vitest';
import tokensCss from './tokens.css?raw';

interface LightDarkPair {
  readonly light: string;
  readonly dark: string;
}

function parseHexColorTokens(css: string): ReadonlyMap<string, LightDarkPair> {
  const tokens = new Map<string, LightDarkPair>();
  const pattern = /--(c-[a-z-]+):\s*light-dark\(\s*(#[0-9a-fA-F]{6})\s*,\s*(#[0-9a-fA-F]{6})\s*\)/g;
  let match: RegExpExecArray | null = pattern.exec(css);

  while (match !== null) {
    const name = match[1];
    const light = match[2];
    const dark = match[3];
    if (name && light && dark) {
      tokens.set(name, { light, dark });
    }
    match = pattern.exec(css);
  }

  return tokens;
}

function srgbChannelToLinear(hexByte: number): number {
  const srgb = hexByte / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex: string): number {
  const r = Number.parseInt(hex.slice(1, 3), 16);
  const g = Number.parseInt(hex.slice(3, 5), 16);
  const b = Number.parseInt(hex.slice(5, 7), 16);

  return (
    0.2126 * srgbChannelToLinear(r) +
    0.7152 * srgbChannelToLinear(g) +
    0.0722 * srgbChannelToLinear(b)
  );
}

function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);

  return (lighter + 0.05) / (darker + 0.05);
}

describe('Helder design token WCAG contrast ratios', () => {
  const tokens = parseHexColorTokens(tokensCss);

  function getHex(name: string, mode: 'light' | 'dark'): string {
    const pair = tokens.get(name);
    expect(pair, `Missing token --${name}`).toBeDefined();
    return pair ? pair[mode] : '#000000';
  }

  const grounds = ['c-bg', 'c-surface', 'c-surface-sub'] as const;

  const requirements: readonly {
    readonly fg: string;
    readonly bg: string;
    readonly min: number;
  }[] = [
    ...grounds.map((bg) => ({ fg: 'c-text', bg, min: 7 })),
    ...grounds.map((bg) => ({ fg: 'c-text-muted', bg, min: 4.5 })),
    ...grounds.map((bg) => ({ fg: 'c-border-strong', bg, min: 3 })),
    ...grounds.map((bg) => ({ fg: 'c-accent', bg, min: 4.5 })),
    { fg: 'c-accent', bg: 'c-accent-soft', min: 4.5 },
    { fg: 'c-accent', bg: 'c-card-back', min: 4.5 },
    { fg: 'c-on-accent', bg: 'c-accent', min: 4.5 },
    { fg: 'c-on-accent', bg: 'c-accent-hover', min: 4.5 },
    { fg: 'c-on-accent', bg: 'c-accent-pressed', min: 4.5 },
    ...grounds.map((bg) => ({ fg: 'c-warm', bg, min: 4.5 })),
    ...grounds.map((bg) => ({ fg: 'c-success', bg, min: 4.5 })),
    ...grounds.map((bg) => ({ fg: 'c-danger', bg, min: 4.5 })),
    { fg: 'c-warm', bg: 'c-card-back', min: 4.5 },
    { fg: 'c-card-back-text', bg: 'c-card-back', min: 7 },
    { fg: 'c-card-back-muted', bg: 'c-card-back', min: 4.5 },
  ];

  it.each(['light', 'dark'] as const)(
    'meets WCAG contrast targets for all token pairs in %s mode',
    (mode) => {
      const failures: string[] = [];

      for (const { fg, bg, min } of requirements) {
        const fgHex = getHex(fg, mode);
        const bgHex = getHex(bg, mode);
        const ratio = contrastRatio(fgHex, bgHex);
        if (ratio < min) {
          failures.push(
            `${mode}: --${fg} (${fgHex}) on --${bg} (${bgHex}) = ${ratio.toFixed(2)}:1 (min ${String(min)}:1)`,
          );
        }
      }

      expect(failures).toEqual([]);
    },
  );
});
