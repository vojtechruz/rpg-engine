import type { Universe } from '../universe/universe.js';
import type { Issue } from '../load/issues.js';
import type { LocalizedText } from './text.js';

/**
 * Links between topics inside a text (design bible 07, "Tooltips", phase 2): `{skill:library-use}`
 * shows the skill's name and opens its tooltip; `{condition:sedated|sedated}` shows its own label
 * (for an inflected form). The kinds are the universe entities a tooltip can explain.
 */
export const LINK_KINDS = ['condition', 'perk', 'skill', 'attribute', 'item', 'enemy'] as const;
export type LinkKind = (typeof LINK_KINDS)[number];

export interface TextLink {
  kind: LinkKind;
  id: string;
  /** The label written in the text, if any; otherwise the entity's name is shown. */
  label?: string;
}
export type TextPart = { text: string } | { link: TextLink };

/** Anything that looks like a link, so a typo in the kind is reported instead of shown raw. */
const ANY_LINK = /\{([a-z][a-z-]*):([^{}|]*)(?:\|([^{}]*))?\}/g;

const isKind = (k: string): k is LinkKind => (LINK_KINDS as readonly string[]).includes(k);

/** Splits a text into plain runs and links; a malformed link stays as plain text. */
export function parseLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const m of text.matchAll(ANY_LINK)) {
    const [whole, kind, id, label] = m;
    if (!isKind(kind!) || !id) continue;
    if (m.index > last) parts.push({ text: text.slice(last, m.index) });
    const shown = label?.trim();
    parts.push({ link: shown ? { kind, id: id.trim(), label: shown } : { kind, id: id.trim() } });
    last = m.index + whole.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

/** The text with every link replaced by its label or the name `nameOf` gives (the id when unknown): for places that show plain text. */
export function plainLinks(text: string, nameOf: (link: TextLink) => string | undefined): string {
  if (!text.includes('{')) return text;
  return parseLinks(text)
    .map((p) => ('text' in p ? p.text : (p.link.label ?? nameOf(p.link) ?? p.link.id)))
    .join('');
}

const LISTS: Record<LinkKind, keyof Universe> = {
  condition: 'conditions',
  perk: 'perks',
  skill: 'skills',
  attribute: 'attributes',
  item: 'items',
  enemy: 'enemies',
};

/** Checks every link in the universe's entity descriptions: a known kind and an existing id. */
export function validateUniverseLinks(u: Universe, file = 'universe.yaml'): Issue[] {
  const issues: Issue[] = [];
  const ids = Object.fromEntries(
    LINK_KINDS.map((k) => [k, new Set((u[LISTS[k]] as { id: string }[]).map((e) => e.id))]),
  ) as Record<LinkKind, Set<string>>;
  const texts = (value: LocalizedText | undefined) => (value === undefined ? [] : typeof value === 'string' ? [value] : Object.values(value));
  const lists = ['attributes', 'skillGroups', 'skills', 'resources', 'conditions', 'abilities', 'perks', 'items', 'enemies', 'archetypes'] as const;
  for (const list of lists) {
    (u[list] as { description?: LocalizedText }[]).forEach((entity, i) => {
      for (const text of texts(entity.description)) {
        for (const m of text.matchAll(ANY_LINK)) {
          const [whole, kind, id] = m;
          const path = `${list}[${i}].description`;
          if (!isKind(kind!)) issues.push({ level: 'error', file, path, message: `unknown link kind "${kind}" in ${whole} (use ${LINK_KINDS.join(', ')})` });
          else if (!ids[kind].has(id!.trim())) issues.push({ level: 'error', file, path, message: `link ${whole} points to no ${kind}` });
        }
      }
    });
  }
  return issues;
}
