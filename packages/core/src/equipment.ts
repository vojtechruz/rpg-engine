import { itemSlot, type EquipSlot } from '@rpg-engine/content-schema';
import type { EngineContext } from './context.js';
import type { CharacterState, GameState, InventoryEntry } from './state.js';

/** The slot an item of the universe is worn in, or undefined for an item that is only carried. */
export function slotOf(ctx: Pick<EngineContext, 'items'>, itemId: string): EquipSlot | undefined {
  const item = ctx.items.get(itemId);
  return item ? itemSlot(item) : undefined;
}

/** The inventory entry worn in a slot, if any. */
export function wornIn(ctx: Pick<EngineContext, 'items'>, c: Pick<CharacterState, 'inventory'>, slot: EquipSlot): InventoryEntry | undefined {
  return c.inventory.find((e) => e.equipped && slotOf(ctx, e.item) === slot);
}

/**
 * Puts away what a character may not wear: items without a slot, and every item after the first
 * in a slot. Saves from before slots could wear two melee weapons; loading settles them.
 */
export function settleEquipment(ctx: Pick<EngineContext, 'items'>, state: GameState): void {
  for (const c of state.party) {
    const taken = new Set<EquipSlot>();
    for (const e of c.inventory) {
      if (!e.equipped) continue;
      const slot = slotOf(ctx, e.item);
      if (slot && !taken.has(slot)) taken.add(slot);
      else e.equipped = false;
    }
  }
}
