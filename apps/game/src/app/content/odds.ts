import type { OddsDisplay } from '@rpg-engine/content-schema';
import type { CheckPreview } from '@rpg-engine/core';
import type { UiKey } from '../i18n/ui-strings';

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

/** The interface string that explains the odds display. */
export function oddsHint(mode: OddsDisplay): UiKey {
  return `odds.${mode}`;
}
