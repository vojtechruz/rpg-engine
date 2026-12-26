import type { Archetype, LocalizedText, PassiveModifier } from '@rpg-engine/content-schema';
import { carryState } from './carry.js';
import { evaluate } from './condition.js';
import type { EngineContext } from './context.js';
import { archetypeLook, isBuilt, sheetBackground, sheetBudget, sheetItems, type CharacterSheet } from './creation.js';
import { EngineError } from './effects.js';
import { slotOf, wornIn } from './equipment.js';
import type { CharacterState, CheckBreakdownLine, GameState } from './state.js';

export interface SkillValue {
  base: number;
  value: number;
  breakdown: CheckBreakdownLine[];
}

function applies(ctx: EngineContext, state: GameState, c: CharacterState, m: PassiveModifier, skill: string): boolean {
  if (m.skill !== 'all' && m.skill !== skill) return false;
  return evaluate(ctx, state, m.when, { actorId: c.id });
}

/**
 * Base skill plus passive modifiers from conditions, perks and items. The
 * breakdown names every source so the UI can show it before the roll.
 */
export function effectiveSkill(ctx: EngineContext, state: GameState, c: CharacterState, skill: string): SkillValue {
  const base = c.skills[skill] ?? 0;
  const breakdown: CheckBreakdownLine[] = [];
  const add = (label: LocalizedText, value: number) => {
    if (value !== 0) breakdown.push({ label, value });
  };
  for (const id of c.conditions) {
    const cond = ctx.conditions.get(id);
    if (!cond) continue;
    for (const m of cond.modifiers) if (applies(ctx, state, c, m, skill)) add(cond.name, m.value);
  }
  for (const id of c.perks) {
    const perk = ctx.perks.get(id);
    if (!perk) continue;
    for (const m of perk.modifiers) if (applies(ctx, state, c, m, skill)) add(perk.name, m.value);
  }
  for (const entry of c.inventory) {
    const item = ctx.items.get(entry.item);
    if (!item || entry.quantity <= 0) continue;
    for (const m of item.modifiers) {
      if (!m.carried && !entry.equipped) continue;
      if (applies(ctx, state, c, m, skill)) add(item.name, m.value);
    }
  }
  const carry = ctx.universe.settings.carry;
  if (carry.enabled && carryState(ctx, c).overloaded) {
    for (const m of carry.penalty) if (applies(ctx, state, c, m, skill)) add(carry.overloaded, m.value);
  }
  const value = Math.max(0, base + breakdown.reduce((s, l) => s + l.value, 0));
  return { base, value, breakdown };
}

/** The party member with the highest effective skill who is still standing. */
export function bestRoller(ctx: EngineContext, state: GameState, skill: string): CharacterState | undefined {
  let best: CharacterState | undefined;
  let bestValue = -1;
  for (const c of state.party) {
    if (c.down) continue;
    const v = effectiveSkill(ctx, state, c, skill).value;
    if (v > bestValue) {
      best = c;
      bestValue = v;
    }
  }
  return best;
}

/**
 * Builds a fresh character from an archetype and the player's sheet (name,
 * attribute and skill changes within the universe's creation rules, a kit).
 * An invalid sheet throws `invalid-sheet`. Resource maxima default from the universe.
 */
export function createCharacter(
  ctx: EngineContext,
  archetype: Archetype,
  opts: { id: string; name?: LocalizedText | undefined; main?: boolean | undefined; controlled?: 'player' | 'story' | undefined; sheet?: CharacterSheet | undefined },
): CharacterState {
  const sheet = opts.sheet ?? {};
  const budget = sheetBudget(ctx.universe, archetype, sheet);
  if (budget.issues.length > 0) throw new EngineError('invalid-sheet', budget.issues.map((i) => i.message).join('; '));
  const skills = budget.skills;
  const resources: Record<string, { current: number; max: number }> = {};
  // A built character has the template's maxima; its background and perks move them.
  const background = isBuilt(ctx.universe, archetype) ? sheetBackground(ctx.universe, archetype, sheet) : undefined;
  const own = isBuilt(ctx.universe, archetype) ? (ctx.universe.settings.creation.custom?.resources ?? {}) : archetype.resources;
  const deltas = [...(background?.resourceMaxDelta ?? []), ...budget.perks.flatMap((id) => ctx.perks.get(id)?.resourceMaxDelta ?? [])];
  for (const r of ctx.universe.resources) {
    const max = Math.max(1, (own[r.id] ?? r.defaultMax) + deltas.filter((d) => d.resource === r.id).reduce((sum, d) => sum + d.delta, 0));
    resources[r.id] = { current: max, max };
  }
  const c: CharacterState = {
    id: opts.id,
    name: sheet.name ?? opts.name ?? archetypeLook(archetype, sheet.portrait).name,
    archetype: archetype.id,
    controlled: opts.controlled ?? 'player',
    main: opts.main ?? false,
    attributes: budget.attributes,
    skills,
    skillXp: {},
    resources,
    conditions: [],
    perks: [...budget.perks],
    abilities: [...new Set([...archetype.abilities, ...(background?.abilities ?? [])])],
    inventory: [],
    counters: {},
    down: false,
  };
  // What the starting shop left stays in the purse, where the universe has money at all.
  if (ctx.universe.settings.money.enabled) c.money = budget.moneyLeft;
  if (budget.background !== undefined) c.background = budget.background;
  const portrait = sheet.portrait ?? archetype.portrait;
  if (portrait !== undefined) c.portrait = portrait;
  for (const i of sheetItems(archetype, sheet, ctx.universe)) {
    const stackable = ctx.items.get(i.item)?.stackable ?? false;
    const existing = stackable ? c.inventory.find((e) => e.item === i.item) : undefined;
    const quantity = i.quantity ?? 1;
    if (existing) existing.quantity += quantity;
    else {
      // One item per slot, even if the content asks for more (the content check reports it).
      const slot = slotOf(ctx, i.item);
      const equipped = i.equipped && slot !== undefined && !wornIn(ctx, c, slot);
      c.inventory.push({ item: i.item, quantity: stackable ? quantity : 1, equipped });
    }
  }
  for (const perkId of c.perks) {
    const perk = ctx.perks.get(perkId);
    if (perk) for (const a of perk.grantsAbilities) if (!c.abilities.includes(a)) c.abilities.push(a);
  }
  return c;
}
