import { resolveText, type LocalizedText, type Universe } from '@rpg-engine/content-schema';
import { assetUrl } from '../content/assets';
import type { UiKey } from '../i18n/ui-strings';

/**
 * What a tooltip is about (design bible 07, "Tooltips"). A trigger names a topic, not a text:
 * the tooltip resolves name, icon and description from the loaded universe, so every place that
 * shows a condition or an item explains it the same way. `text` is for one-off hints (a clue,
 * an icon button) that have no entity behind them.
 */
export type TipTopic =
  | { kind: 'condition' | 'perk' | 'skill' | 'attribute' | 'item' | 'enemy'; id: string }
  | { kind: 'text'; title: LocalizedText | string; body?: LocalizedText | string; icon?: string };

/** A tooltip ready to render: every text resolved to the current language. */
export interface TipView {
  title: string;
  /** The topic's kind in words ("Condition"), absent for plain text hints. */
  kindKey?: UiKey;
  body?: string;
  icon?: string;
}

/** The parts of the app state a topic resolves against. */
export interface TipContext {
  universe: Universe | undefined;
  universeDir: string | undefined;
  language: string;
  fallback: string;
}

const KIND_KEYS = {
  condition: 'tip.kind.condition',
  perk: 'tip.kind.perk',
  skill: 'tip.kind.skill',
  attribute: 'tip.kind.attribute',
  item: 'tip.kind.item',
  enemy: 'tip.kind.enemy',
} as const satisfies Record<string, UiKey>;

/** Resolves a topic into what the tooltip shows; an unknown id still shows the id, never nothing. */
export function resolveTip(topic: TipTopic, ctx: TipContext): TipView {
  const text = (value: LocalizedText | string | undefined) =>
    value === undefined ? undefined : typeof value === 'string' ? value : resolveText(value, ctx.language, ctx.fallback);
  if (topic.kind === 'text') return { title: text(topic.title) ?? '', body: text(topic.body), icon: topic.icon };
  const u = ctx.universe;
  const entity = (() => {
    switch (topic.kind) {
      case 'condition':
        return u?.conditions.find((c) => c.id === topic.id);
      case 'perk':
        return u?.perks.find((p) => p.id === topic.id);
      case 'skill':
        return u?.skills.find((s) => s.id === topic.id);
      case 'attribute':
        return u?.attributes.find((a) => a.id === topic.id);
      case 'item':
        return u?.items.find((i) => i.id === topic.id);
      case 'enemy':
        return u?.enemies.find((e) => e.id === topic.id);
    }
  })();
  const path = entity && ('icon' in entity ? entity.icon : 'image' in entity ? entity.image : undefined);
  return {
    title: text(entity?.name) ?? topic.id,
    kindKey: KIND_KEYS[topic.kind],
    body: text(entity?.description),
    icon: assetUrl(ctx.universeDir, path as string | undefined),
  };
}
