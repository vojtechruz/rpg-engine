import type { Universe } from '@rpg-engine/content-schema';
import type { EngineContext } from './context.js';
import type { CharacterState } from './state.js';

/** What a character carries against what the universe lets them carry. */
export interface CarryState {
  /** False when the universe ignores weight; load and capacity are then 0. */
  enabled: boolean;
  load: number;
  capacity: number;
  overloaded: boolean;
  unit?: string;
}

export interface CarriedEntry {
  item: string;
  quantity?: number;
}

/** Total weight of the entries, by the universe's item definitions. */
export function carryLoad(universe: Universe, entries: readonly CarriedEntry[], weightOf?: (item: string) => number): number {
  const weight = weightOf ?? ((id: string) => universe.items.find((i) => i.id === id)?.weight ?? 0);
  return round(entries.reduce((sum, e) => sum + weight(e.item) * (e.quantity ?? 1), 0));
}

/** `base + perPoint × attribute` from `settings.carry`. */
export function carryCapacity(universe: Universe, attributes: Record<string, number>): number {
  const c = universe.settings.carry;
  const attribute = c.attribute === undefined ? 0 : (attributes[c.attribute] ?? 0);
  return round(c.base + c.perPoint * attribute);
}

/** Load and capacity for a set of attributes and entries (character creation uses this before a character exists). */
export function carryBudget(universe: Universe, attributes: Record<string, number>, entries: readonly CarriedEntry[], weightOf?: (item: string) => number): CarryState {
  const c = universe.settings.carry;
  const unit = c.unit;
  if (!c.enabled) return { enabled: false, load: 0, capacity: 0, overloaded: false, ...(unit === undefined ? {} : { unit }) };
  const load = carryLoad(universe, entries, weightOf);
  const capacity = carryCapacity(universe, attributes);
  return { enabled: true, load, capacity, overloaded: load > capacity, ...(unit === undefined ? {} : { unit }) };
}

/** Load and capacity of a character in play. */
export function carryState(ctx: EngineContext, c: CharacterState): CarryState {
  return carryBudget(ctx.universe, c.attributes, c.inventory, (id) => ctx.items.get(id)?.weight ?? 0);
}

/** Weights are decimals (0.3 kg); keep sums readable. */
function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}
