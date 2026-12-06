import type { Archetype, LocalizedText, Universe } from '@rpg-engine/content-schema';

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
}

export interface SheetIssue {
  kind: 'attribute' | 'skill' | 'kit' | 'points' | 'disabled';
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
  const rules = universe.settings.creation;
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
  return { attributes, skills, baseAttributes, baseSkills, attributePointsLeft, skillPointsLeft, issues };
}

/** The items a sheet starts with: the chosen kit's, else the archetype's. */
export function sheetItems(archetype: Archetype, sheet: CharacterSheet = {}): Archetype['items'] {
  const kit = sheet.kit !== undefined ? archetype.kits.find((k) => k.id === sheet.kit) : undefined;
  return kit ? kit.items : archetype.items;
}
