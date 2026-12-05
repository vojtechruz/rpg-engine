import type { OddsDisplay } from '@rpg-engine/content-schema';
import type { CheckPreview } from '@rpg-engine/core';

/** What the universe wants shown before a roll: bands with dots, an exact percentage, or nothing. */
export function oddsText(pv: CheckPreview, mode: OddsDisplay, lang: string): string {
  switch (mode) {
    case 'exact':
      return `${Math.round(pv.chance * 100)}%`;
    case 'hidden':
      return '?';
    case 'bands': {
      const label = pv.band.label;
      const text = typeof label === 'string' ? label : (label[lang] ?? label['en'] ?? Object.values(label)[0] ?? '');
      const dots = '●'.repeat(pv.band.index + 1) + '○'.repeat(pv.band.count - pv.band.index - 1);
      return `${dots} ${text}`;
    }
  }
}

export function oddsHint(mode: OddsDisplay): string {
  return { bands: 'odds shown as bands', exact: 'odds shown exactly', hidden: 'odds hidden' }[mode];
}
