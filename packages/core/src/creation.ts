import { itemSlot, type Archetype, type EquipSlot, type LocalizedText, type Universe } from '@rpg-engine/content-schema';

/**
 * What the player decided about one party member before the game: a name,
 * attribute and skill values that differ from the archetype, an equipment
 * kit. Everything is optional; an empty sheet is the archetype as written.
 */
export interface CharacterSheet {
  name?: LocalizedText | undefined;
  /** Final attribute values, by attribute id; missing ones stay at the archetype's. */
  attributes?: Record<string, number> | undefined;
  /** Final skill values, by skill id; missing ones stay at the archetype's. */
  skills?: Record<string, number> | undefined;
  /** Id of one of the archetype's `kits`; none means the archetype's `items`. */
  kit?: string | undefined;
  /** One of the custom template's `portraits`, or of the archetype's own faces (`portrait`, `looks`). */
  portrait?: string | undefined;
  /** Custom character only: the perks picked from the template's `perks`. */
  perks?: string[] | undefined;
  /** Custom character only: the items bought for the template's `money`, one id per piece. */
  items?: string[] | undefined;
}

/** The archetype id of the custom character (`universe.settings.creation.custom`). */
export const CUSTOM_ARCHETYPE = 'custom';

/**
 * The custom character's template as an archetype: flat attributes, the template's skills, no
 * perks or items of its own. The engine treats it like any archetype; what the player picked
 * (portrait, perks, bought items) is on the sheet. None when the universe has no template.
 */
export function customArchetype(universe: Universe): Archetype | undefined {
  const t = universe.settings.creation.custom;
  if (!t) return undefined;
  return {
    id: CUSTOM_ARCHETYPE,
    name: t.name,
    ...(t.image !== undefined ? { portrait: t.image } : {}),
    description: t.description,
    looks: [],
    attributes: Object.fromEntries(universe.attributes.map((a) => [a.id, t.attributes])),
    skills: { ...t.skills },
    perks: [],
    abilities: [],
    items: [],
    kits: [],
    resources: { ...t.resources },
    money: 0,
  };
}

/** Whether the starting shop sells more than one piece: things that pile up or get used up. */
export function buyableTwice(item: { stackable: boolean; kind: string }): boolean {
  return item.stackable || item.kind === 'consumable';
}

/** Whether the archetype is the custom character's template. */
export function isCustom(archetype: Pick<Archetype, 'id'>): boolean {
  return archetype.id === CUSTOM_ARCHETYPE;
}

export interface SheetIssue {
  kind: 'attribute' | 'skill' | 'kit' | 'points' | 'disabled' | 'portrait' | 'perk' | 'item' | 'money';
  id?: string | undefined;
  message: string;
}

/** A sheet checked against the universe's creation rules. */
export interface SheetBudget {
  /** Final attribute values for every attribute of the universe. */
  attributes: Record<string, number>;
  /** Final skill values for every skill of the universe. */
  skills: Record<string, number>;
  /** Attribute values the archetype gives before the player's changes. */
  baseAttributes: Record<string, number>;
  /** Skill values the archetype gives, derived from the final attributes where a skill has no value of its own. */
  baseSkills: Record<string, number>;
  attributePointsLeft: number;
  skillPointsLeft: number;
  /** Money the character starts with and what is left after the items a custom character bought. */
  money: number;
  moneyLeft: number;
  /** Perks a custom character still has to pick; 0 for an archetype. */
  perkPicksLeft: number;
  issues: SheetIssue[];
}

/**
 * The archetype's skill values, with the fallback the engine uses for a skill
 * the archetype does not list: the value of its `baseAttribute`, else 0.
 */
export function archetypeSkills(universe: Universe, archetype: Archetype, attributes: Record<string, number>): Record<string, number> {
  const skills: Record<string, number> = {};
  for (const skill of universe.skills) {
    const own = archetype.skills[skill.id];
    if (own !== undefined) skills[skill.id] = own;
    else if (skill.baseAttribute !== undefined) skills[skill.id] = attributes[skill.baseAttribute] ?? 0;
    else skills[skill.id] = 0;
  }
  return skills;
}

/**
 * Resolves a sheet against an archetype and the universe's creation rules.
 * Pure: the UI calls it on every change to show the points left and the
 * reasons a sheet cannot start; `createCharacter` calls it once to refuse an
 * invalid one.
 */
export function sheetBudget(universe: Universe, archetype: Archetype, sheet: CharacterSheet = {}): SheetBudget {
  const template = isCustom(archetype) ? universe.settings.creation.custom : undefined;
  // A custom character spends the template's points from its flat base: only the ranges bound it.
  const rules = template
    ? { ...universe.settings.creation, enabled: true, attributePoints: template.attributePoints, skillPoints: template.skillPoints, attributeShift: 100, skillShift: 100 }
    : universe.settings.creation;
  const issues: SheetIssue[] = [];
  const baseAttributes: Record<string, number> = {};
  const attributes: Record<string, number> = {};
  let attributeSpent = 0;
  for (const a of universe.attributes) {
    const base = archetype.attributes[a.id] ?? 0;
    const value = sheet.attributes?.[a.id] ?? base;
    baseAttributes[a.id] = base;
    attributes[a.id] = value;
    if (value === base) continue;
    if (!rules.enabled) issues.push({ kind: 'disabled', id: a.id, message: `this universe does not allow changing attributes` });
    if (value < rules.attributeRange.min || value > rules.attributeRange.max) {
      issues.push({ kind: 'attribute', id: a.id, message: `${a.id} must stay within ${rules.attributeRange.min}..${rules.attributeRange.max}` });
    }
    if (Math.abs(value - base) > rules.attributeShift) {
      issues.push({ kind: 'attribute', id: a.id, message: `${a.id} may move at most ${rules.attributeShift} from the archetype's ${base}` });
    }
    attributeSpent += value - base;
  }
  for (const id of Object.keys(sheet.attributes ?? {})) {
    if (!(id in baseAttributes)) issues.push({ kind: 'attribute', id, message: `unknown attribute ${id}` });
  }

  const baseSkills = archetypeSkills(universe, archetype, attributes);
  const skills: Record<string, number> = {};
  let skillSpent = 0;
  for (const s of universe.skills) {
    const base = baseSkills[s.id] ?? 0;
    const value = sheet.skills?.[s.id] ?? base;
    skills[s.id] = value;
    if (value === base) continue;
    if (!rules.enabled) issues.push({ kind: 'disabled', id: s.id, message: `this universe does not allow changing skills` });
    if (value < rules.skillRange.min || value > rules.skillRange.max) {
      issues.push({ kind: 'skill', id: s.id, message: `${s.id} must stay within ${rules.skillRange.min}..${rules.skillRange.max}` });
    }
    if (Math.abs(value - base) > rules.skillShift) {
      issues.push({ kind: 'skill', id: s.id, message: `${s.id} may move at most ${rules.skillShift} from the archetype's ${base}` });
    }
    skillSpent += value - base;
  }
  for (const id of Object.keys(sheet.skills ?? {})) {
    if (!(id in skills)) issues.push({ kind: 'skill', id, message: `unknown skill ${id}` });
  }

  const attributePointsLeft = rules.attributePoints - attributeSpent;
  const skillPointsLeft = rules.skillPoints - skillSpent;
  if (attributePointsLeft < 0) issues.push({ kind: 'points', message: `${-attributePointsLeft} attribute point(s) over the budget of ${rules.attributePoints}` });
  if (skillPointsLeft < 0) issues.push({ kind: 'points', message: `${-skillPointsLeft} skill point(s) over the budget of ${rules.skillPoints}` });
  if (sheet.kit !== undefined && !archetype.kits.some((k) => k.id === sheet.kit)) {
    issues.push({ kind: 'kit', id: sheet.kit, message: `archetype ${archetype.id} has no kit ${sheet.kit}` });
  }
  // An archetype's money is its own; nothing is bought from it before the game.
  let money = archetype.money;
  let moneyLeft = archetype.money;
  let perkPicksLeft = 0;
  if (template) {
    if (sheet.portrait !== undefined && !template.portraits.includes(sheet.portrait)) {
      issues.push({ kind: 'portrait', id: sheet.portrait, message: `${sheet.portrait} is not a portrait of the custom character` });
    } else if (sheet.portrait === undefined && template.portraits.length > 0) {
      issues.push({ kind: 'portrait', message: 'pick a portrait' });
    }
    const perks = sheet.perks ?? [];
    const picks = Math.min(template.perkPicks, template.perks.length);
    for (const id of perks) {
      if (!template.perks.includes(id)) issues.push({ kind: 'perk', id, message: `${id} is not a perk a custom character may pick` });
    }
    if (new Set(perks).size !== perks.length) issues.push({ kind: 'perk', message: 'a perk is picked twice' });
    perkPicksLeft = picks - perks.length;
    if (perkPicksLeft > 0) issues.push({ kind: 'perk', message: `pick ${perkPicksLeft} more perk(s)` });
    if (perkPicksLeft < 0) issues.push({ kind: 'perk', message: `${-perkPicksLeft} perk(s) over the ${picks} allowed` });
    money = template.money;
    let spent = 0;
    const bought = new Set<string>();
    for (const id of sheet.items ?? []) {
      const item = universe.items.find((i) => i.id === id);
      if (!item?.buyableAtStart || item.price === undefined) {
        issues.push({ kind: 'item', id, message: `${id} cannot be bought at the start` });
        continue;
      }
      if (bought.has(id) && !buyableTwice(item)) issues.push({ kind: 'item', id, message: `${id} can be bought only once` });
      bought.add(id);
      spent += item.price;
    }
    moneyLeft = money - spent;
    if (moneyLeft < 0) issues.push({ kind: 'money', message: `${-moneyLeft} over the starting money of ${money}` });
  } else {
    if (sheet.portrait !== undefined && !archetypePortraits(archetype).includes(sheet.portrait)) {
      issues.push({ kind: 'portrait', id: sheet.portrait, message: `${sheet.portrait} is not a portrait of archetype ${archetype.id}` });
    }
    for (const key of ['perks', 'items'] as const) {
      if (sheet[key] !== undefined) issues.push({ kind: 'disabled', id: key, message: `only a custom character picks its ${key}` });
    }
  }
  return { attributes, skills, baseAttributes, baseSkills, attributePointsLeft, skillPointsLeft, money, moneyLeft, perkPicksLeft, issues };
}

/** The items a sheet starts with: the chosen kit's, else the archetype's; a custom character's are the bought ones. */
export function sheetItems(archetype: Archetype, sheet: CharacterSheet = {}, universe?: Universe): Archetype['items'] {
  if (isCustom(archetype)) {
    // Bought items go into their free slot by themselves (as in drd-game); the rest waits in the pack.
    const worn = new Set<EquipSlot>();
    return (sheet.items ?? []).map((id) => {
      const item = universe?.items.find((i) => i.id === id);
      const slot = item ? itemSlot(item) : undefined;
      const equipped = slot !== undefined && !worn.has(slot);
      if (slot && equipped) worn.add(slot);
      // One purchase is one pack: a box of cartridges goes into the pack as its rounds.
      return { item: id, equipped, quantity: item?.packOf ?? 1 };
    });
  }
  const kit = sheet.kit !== undefined ? archetype.kits.find((k) => k.id === sheet.kit) : undefined;
  return kit ? kit.items : archetype.items;
}

/** The faces an archetype may wear: its own portrait first, then its `looks`. */
export function archetypePortraits(archetype: Archetype): string[] {
  return [...(archetype.portrait !== undefined ? [archetype.portrait] : []), ...archetype.looks.map((l) => l.portrait)];
}

/**
 * The archetype's name and description as they go with a portrait: a look may carry its own
 * (the other grammatical gender), anything else is the archetype's.
 */
export function archetypeLook(archetype: Archetype, portrait: string | undefined): Pick<Archetype, 'name' | 'description'> {
  const look = portrait === undefined ? undefined : archetype.looks.find((l) => l.portrait === portrait);
  return { name: look?.name ?? archetype.name, description: look?.description ?? archetype.description };
}
