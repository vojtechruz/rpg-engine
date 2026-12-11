import { parseLinks, resolveText, type LinkKind, type LocalizedText, type TextLink, type Universe } from '@rpg-engine/content-schema';
import { assetUrl } from '../content/assets';
import type { UiKey } from '../i18n/ui-strings';

/**
 * What a tooltip is about (design bible 07, "Tooltips"). A trigger names a topic, not a text:
 * the tooltip resolves name, icon and description from the loaded universe, so every place that
 * shows a condition or an item explains it the same way. `text` is for one-off hints (a clue,
 * an icon button) that have no entity behind them.
 */
export type TipTopic =
  /** `scene: false` leaves the entity's scene out, for a screen that already shows it large (06). */
  | { kind: LinkKind; id: string; scene?: false }
  | { kind: 'text'; title: LocalizedText | string; body?: LocalizedText | string; icon?: string };

/** A run of the description: plain text, or a link to another topic shown by its label. */
export type TipPart = { text: string } | { topic: TipTopic; label: string };

/** A tooltip ready to render: every text resolved to the current language, links resolved to names. */
export interface TipView {
  title: string;
  /** The topic's kind in words ("Condition"), absent for plain text hints. */
  kindKey?: UiKey;
  /** The description split into text and links; empty without one. */
  parts: TipPart[];
  /** A skill's base attribute by name, shown beside the kind. */
  base?: string;
  icon?: string;
  /** An attribute's or skill's picture at work, shown over the description. */
  scene?: string;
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
  const text = (value: LocalizedText | string | undefined) => textIn(value, ctx);
  const body = (value: LocalizedText | string | undefined) => textParts(value, ctx);
  if (topic.kind === 'text') return { title: text(topic.title) ?? '', parts: body(topic.body), icon: topic.icon };
  const entity = entityOf(topic, ctx.universe);
  const path = entity && ('icon' in entity ? entity.icon : 'image' in entity ? entity.image : undefined);
  return {
    title: text(entity?.name) ?? topic.id,
    kindKey: KIND_KEYS[topic.kind],
    parts: body(entity?.description),
    icon: assetUrl(ctx.universeDir, path as string | undefined),
    scene: topic.scene !== false && entity && 'scene' in entity ? assetUrl(ctx.universeDir, entity.scene) : undefined,
    base: entity && 'baseAttribute' in entity ? (text(ctx.universe?.attributes.find((a) => a.id === entity.baseAttribute)?.name) ?? entity.baseAttribute) : undefined,
  };
}

/** A text in the current language, undefined when there is none. */
export function textIn(value: LocalizedText | string | undefined, ctx: TipContext): string | undefined {
  return value === undefined ? undefined : typeof value === 'string' ? value : resolveText(value, ctx.language, ctx.fallback);
}

/** A text split into plain runs and links to topics, each link labelled with its written label or the linked entity's name. */
export function textParts(value: LocalizedText | string | undefined, ctx: TipContext): TipPart[] {
  const s = textIn(value, ctx);
  if (!s) return [];
  return parseLinks(s).map((p) =>
    'text' in p ? p : { topic: { kind: p.link.kind, id: p.link.id }, label: p.link.label ?? textIn(entityOf(p.link, ctx.universe)?.name, ctx) ?? p.link.id },
  );
}

/** The universe entity a link or topic names, undefined when the universe has none. */
export function entityOf(link: Pick<TextLink, 'kind' | 'id'>, u: Universe | undefined) {
  switch (link.kind) {
    case 'condition':
      return u?.conditions.find((c) => c.id === link.id);
    case 'perk':
      return u?.perks.find((p) => p.id === link.id);
    case 'skill':
      return u?.skills.find((s) => s.id === link.id);
    case 'attribute':
      return u?.attributes.find((a) => a.id === link.id);
    case 'item':
      return u?.items.find((i) => i.id === link.id);
    case 'enemy':
      return u?.enemies.find((e) => e.id === link.id);
  }
}
