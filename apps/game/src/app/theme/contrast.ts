/**
 * WCAG contrast of the pairs the stylesheet puts together, against the ratios of design bible
 * 09: text 4.5:1 on its surface (muted text too), UI colours and the focus ring 3:1. The build
 * step reports failing pairs of a universe; the values stay the universe's to change.
 */
import type { Theme } from './theme-tokens';

export interface ContrastPair {
  /** What the pair is, in the words of the stylesheet. */
  what: string;
  foreground: string;
  background: string;
  ratio: number;
  required: number;
}

/** Relative luminance of a `#rrggbb` colour (sRGB, WCAG 2). */
export function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** The colour of `top` drawn with `alpha` over `under`, as the page composites it. */
export function blend(top: string, under: string, alpha: number): string {
  const t = rgb(top);
  const u = rgb(under);
  return '#' + t.map((c, i) => Math.round(c * alpha + u[i]! * (1 - alpha)).toString(16).padStart(2, '0')).join('');
}

function rgb(hex: string): number[] {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) throw new Error(`not a #rrggbb colour: ${hex}`);
  return [parseInt(m[1]!, 16), parseInt(m[2]!, 16), parseInt(m[3]!, 16)];
}

/** Every pair the stylesheet composes from the theme, with its ratio and the ratio 09 requires. */
export function contrastPairs(theme: Theme): ContrastPair[] {
  const b = theme.color.base;
  const s = theme.color.semantic;
  const pairs: [string, string, string, number][] = [
    ['text on background', b.text, b.background, 4.5],
    ['text on surface', b.text, b.surface, 4.5],
    ['text on surface_raised', b.text, b.surface_raised, 4.5],
    ['text_muted on background', b.text_muted, b.background, 4.5],
    ['text_muted on surface', b.text_muted, b.surface, 4.5],
    ['text_muted on surface_raised', b.text_muted, b.surface_raised, 4.5],
    ['primary button text (background on primary)', b.background, b.primary, 4.5],
    ['primary button muted line (background at 90 % on primary)', blend(b.background, b.primary, 0.9), b.primary, 4.5],
    ['acting tag, current map node (background on accent)', b.background, b.accent, 4.5],
    ['current map node muted line (background at 90 % on accent)', blend(b.background, b.accent, 0.9), b.accent, 4.5],
    ['error text on surface', s.error, b.surface, 4.5],
    ['error bar text (error on error 15 % over surface)', s.error, blend(s.error, b.surface, 0.15), 4.5],
    ['clock low (warning on surface)', s.warning, b.surface, 4.5],
    ['resolved hotspot glyph (clue.resolved on surface)', s.clue.resolved, b.surface, 4.5],
    ['primary on surface (focus ring, selection)', b.primary, b.surface, 3],
    ['primary on background (focus ring)', b.primary, b.background, 3],
    ['accent on surface', b.accent, b.surface, 3],
    ['available hotspot ring (clue.available on surface)', s.clue.available, b.surface, 3],
    ['glimpsed hotspot ring (clue.glimpsed on surface)', s.clue.glimpsed, b.surface, 3],
    ['resolved hotspot ring (clue.resolved on surface)', s.clue.resolved, b.surface, 3],
  ];
  for (const role of ['positive', 'negative', 'neutral', 'info', 'success', 'warning'] as const) pairs.push([`${role} as log text on surface`, s[role], b.surface, 4.5]);
  for (const group of ['health', 'mental'] as const) {
    const values = s[group];
    if (!values) continue;
    for (const [state, hex] of Object.entries(values)) pairs.push([`${group}.${state} bar fill on its track (surface_raised)`, hex, b.surface_raised, 3]);
  }
  for (const [degree, hex] of Object.entries(s.check)) pairs.push([`check.${degree} rule on surface`, hex, b.surface, 3]);
  return pairs.map(([what, foreground, background, required]) => ({ what, foreground, background, ratio: contrastRatio(foreground, background), required }));
}

export function contrastFailures(theme: Theme): ContrastPair[] {
  return contrastPairs(theme).filter((p) => p.ratio < p.required);
}
