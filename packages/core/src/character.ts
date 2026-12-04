import type { Archetype, LocalizedText, PassiveModifier } from '@rpg-engine/content-schema';
import { evaluate } from './condition.js';
import type { EngineContext } from './context.js';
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

/** Builds a fresh character from an archetype. Resource maxima default from the universe. */
export function createCharacter(
  ctx: EngineContext,
  archetype: Archetype,
  opts: { id: string; name?: LocalizedText | undefined; main?: boolean | undefined; controlled?: 'player' | 'story' | undefined },
): CharacterState {
  const skills: Record<string, number> = {};
  for (const skill of ctx.universe.skills) {
    const fromArchetype = archetype.skills[skill.id];
    if (fromArchetype !== undefined) skills[skill.id] = fromArchetype;
    else if (skill.baseAttribute !== undefined) skills[skill.id] = archetype.attributes[skill.baseAttribute] ?? 0;
    else skills[skill.id] = 0;
  }
  const resources: Record<string, { current: number; max: number }> = {};
  for (const r of ctx.universe.resources) {
    const max = archetype.resources[r.id] ?? r.defaultMax;
    resources[r.id] = { current: max, max };
  }
  const c: CharacterState = {
    id: opts.id,
    name: opts.name ?? archetype.name,
    archetype: archetype.id,
    controlled: opts.controlled ?? 'player',
    main: opts.main ?? false,
    attributes: { ...archetype.attributes },
    skills,
    skillXp: {},
    resources,
    conditions: [],
    perks: [...archetype.perks],
    abilities: [...archetype.abilities],
    inventory: [],
    counters: {},
    down: false,
  };
  if (archetype.portrait !== undefined) c.portrait = archetype.portrait;
  for (const i of archetype.items) {
    const stackable = ctx.items.get(i.item)?.stackable ?? false;
    const existing = stackable ? c.inventory.find((e) => e.item === i.item) : undefined;
    if (existing) existing.quantity += 1;
    else c.inventory.push({ item: i.item, quantity: 1, equipped: i.equipped });
  }
  for (const perkId of c.perks) {
    const perk = ctx.perks.get(perkId);
    if (perk) for (const a of perk.grantsAbilities) if (!c.abilities.includes(a)) c.abilities.push(a);
  }
  return c;
}
