import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadScenario, loadUniverse, validateUniverseRefs, type Item, type Universe } from '@rpg-engine/content-schema/node';
import { EngineError, createContext, deserializeState, equip, serializeState, start, weaponOptions, wornIn } from '../src/index.js';

// Equipment slots after drd-game: one melee weapon in the hand, one ranged weapon, one armour.
// Wearing a second item of a slot puts the first into the pack.
const root = resolve(import.meta.dirname, '../../../content');
const loaded = loadUniverse(resolve(root, 'universes/lovecraft')).data!;
const coat = loaded.items.find((i) => i.id === 'wool-coat')!;
const knife = loaded.items.find((i) => i.id === 'knife')!;
const extra: Item[] = [
  { ...coat, id: 'leather-vest', name: 'Leather vest', armor: { value: 2 } },
  { ...knife, id: 'cosh', name: 'Cosh' },
];
const universe: Universe = { ...loaded, items: [...loaded.items, ...extra] };
const scenario = loadScenario(resolve(root, 'campaigns/missing-scholar/scenarios/the-missing-scholar'), loaded).data!;
const ctx = createContext(universe, scenario);

function game() {
  const { state } = start(ctx, { party: [{ archetype: 'investigator', main: true }], seed: 'slots' });
  const c = state.party[0]!;
  c.inventory.push({ item: 'leather-vest', quantity: 1, equipped: false }, { item: 'cosh', quantity: 1, equipped: false }, { item: 'knife', quantity: 1, equipped: false });
  return state;
}

describe('equipment slots', () => {
  it('wears one armour: the vest puts the coat into the pack', () => {
    const s = game();
    expect(wornIn(ctx, s.party[0]!, 'armor')?.item).toBe('wool-coat');
    const after = equip(ctx, s, s.party[0]!.id, 'leather-vest', true).state;
    const c = after.party[0]!;
    expect(wornIn(ctx, c, 'armor')?.item).toBe('leather-vest');
    expect(c.inventory.find((e) => e.item === 'wool-coat')?.equipped).toBe(false);
  });

  it('keeps a melee weapon in the hand and a ranged one in its own slot', () => {
    const s = game();
    let after = equip(ctx, s, s.party[0]!.id, 'knife', true).state;
    expect(wornIn(ctx, after.party[0]!, 'hand')?.item).toBe('knife');
    expect(wornIn(ctx, after.party[0]!, 'ranged')?.item).toBe('revolver');
    after = equip(ctx, after, after.party[0]!.id, 'cosh', true).state;
    expect(wornIn(ctx, after.party[0]!, 'hand')?.item).toBe('cosh');
    expect(weaponOptions(ctx, after.party[0]!).filter((w) => w.item).map((w) => w.item!.id).sort()).toEqual(['cosh', 'revolver']);
  });

  it('refuses to wear what has no slot', () => {
    const s = game();
    expect(() => equip(ctx, s, s.party[0]!.id, 'lockpick-set', true)).toThrow(EngineError);
  });

  it('settles an old save that wore two armours', () => {
    const s = game();
    s.party[0]!.inventory.find((e) => e.item === 'leather-vest')!.equipped = true;
    const loadedState = deserializeState(ctx, serializeState(s));
    expect(loadedState.party[0]!.inventory.filter((e) => e.equipped && (e.item === 'wool-coat' || e.item === 'leather-vest'))).toHaveLength(1);
  });

  it('reports an archetype that wears two armours or a tool', () => {
    const bad: Universe = {
      ...universe,
      archetypes: universe.archetypes.map((a, i) => (i === 0 ? { ...a, items: [{ item: 'wool-coat', equipped: true, quantity: 1 }, { item: 'leather-vest', equipped: true, quantity: 1 }, { item: 'lantern', equipped: true, quantity: 1 }] } : a)),
    };
    const messages = validateUniverseRefs(bad).map((i) => i.message);
    expect(messages).toContainEqual(expect.stringContaining('both worn in the armor slot'));
    expect(messages).toContainEqual(expect.stringContaining('cannot be worn'));
  });
});
