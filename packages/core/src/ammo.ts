import type { Item } from '@rpg-engine/content-schema';
import type { EngineContext } from './context.js';
import type { CharacterState, InventoryEntry } from './state.js';

/*
 * Ammunition (design bible 06, after drd-game's A18). A weapon with `weapon.ammo` fires rounds
 * of that type, one per shot, from the stacks the character carries. A weapon with `ammoMax`
 * holds that many rounds: it shoots from what is loaded, reloading in combat costs a turn, and
 * between fights there is always time to reload. Enemies shoot without counting.
 */

/** How a weapon stands with its rounds. */
export interface WeaponAmmo {
  type: string;
  /** Rounds in the weapon, for one that holds them. */
  loaded?: number | undefined;
  capacity?: number | undefined;
  /** Rounds of the type carried outside the weapon. */
  spare: number;
  /** Whether the weapon can fire now. */
  ready: boolean;
  /** Whether a turn spent reloading would put a round in. */
  canReload: boolean;
}

/**
 * The carried stacks of rounds of a type, the first fired first: ordinary rounds in inventory
 * order, then the reserve ones (silver), as drd-game fires plain arrows before silver.
 */
export function roundsOf(ctx: EngineContext, c: CharacterState, type: string): InventoryEntry[] {
  const all = c.inventory.filter((e) => e.quantity > 0 && ctx.items.get(e.item)?.ammo?.type === type);
  const reserve = (e: InventoryEntry) => ctx.items.get(e.item)?.ammo?.reserve === true;
  return [...all.filter((e) => !reserve(e)), ...all.filter(reserve)];
}

export function spareRounds(ctx: EngineContext, c: CharacterState, type: string): number {
  return roundsOf(ctx, c, type).reduce((n, e) => n + e.quantity, 0);
}

/** The ammunition state of a weapon entry, or undefined for a weapon that fires none. */
export function weaponAmmo(ctx: EngineContext, c: CharacterState, entry: InventoryEntry): WeaponAmmo | undefined {
  const weapon = ctx.items.get(entry.item)?.weapon;
  if (weapon?.ammo === undefined) return undefined;
  const spare = spareRounds(ctx, c, weapon.ammo);
  if (weapon.ammoMax === undefined) return { type: weapon.ammo, spare, ready: spare > 0, canReload: false };
  const loaded = entry.loaded ?? 0;
  return { type: weapon.ammo, loaded, capacity: weapon.ammoMax, spare, ready: loaded > 0, canReload: loaded < weapon.ammoMax && spare > 0 };
}

/** Takes one round of a type out of the stacks; returns the item fired, or undefined when none is left. */
export function takeRound(ctx: EngineContext, c: CharacterState, type: string): Item | undefined {
  const stack = roundsOf(ctx, c, type)[0];
  if (!stack) return undefined;
  stack.quantity -= 1;
  if (stack.quantity <= 0) c.inventory.splice(c.inventory.indexOf(stack), 1);
  return ctx.items.get(stack.item);
}

/** Fills a weapon that holds rounds from the stacks; returns how many went in. */
export function reload(ctx: EngineContext, c: CharacterState, entry: InventoryEntry): number {
  const weapon = ctx.items.get(entry.item)?.weapon;
  if (weapon?.ammo === undefined || weapon.ammoMax === undefined) return 0;
  let moved = 0;
  while ((entry.loaded ?? 0) < weapon.ammoMax && takeRound(ctx, c, weapon.ammo)) {
    entry.loaded = (entry.loaded ?? 0) + 1;
    moved++;
  }
  entry.loaded ??= 0;
  return moved;
}

/** Between fights: every worn weapon that holds rounds is loaded as full as the stacks allow. */
export function reloadAll(ctx: EngineContext, c: CharacterState): void {
  for (const e of [...c.inventory]) if (e.equipped) reload(ctx, c, e);
}

/**
 * Takes the rounds out of a weapon before it leaves the character (given away or dropped), so
 * they stay in the pack. Unloads the first entry of the item, the one that leaves first.
 */
export function unload(ctx: EngineContext, c: CharacterState, itemId: string): void {
  const entry = c.inventory.find((e) => e.item === itemId);
  const type = ctx.items.get(itemId)?.weapon?.ammo;
  if (!entry || type === undefined || !entry.loaded) return;
  const round = roundsOf(ctx, c, type)[0]?.item ?? ctx.universe.items.find((i) => i.ammo?.type === type)?.id;
  if (round === undefined) return;
  const stack = c.inventory.find((e) => e.item === round);
  if (stack) stack.quantity += entry.loaded;
  else c.inventory.push({ item: round, quantity: entry.loaded, equipped: false });
  entry.loaded = 0;
}
