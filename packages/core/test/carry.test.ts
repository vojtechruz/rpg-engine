import { describe, expect, it } from 'vitest';
import { EngineError, addItem, carryBudget, carryState, dropItem, effectiveSkill, giveItem, start } from '../src/index.js';
import { loadExample } from './helpers.js';

// Encumbrance: weights add up against `base + perPoint × attribute`; over
// the line the universe's penalty joins every check, nothing is refused.
const ctx = loadExample();
const carry = ctx.universe.settings.carry;

describe('carry', () => {
  const party = [{ archetype: 'investigator', main: true }, { archetype: 'fighter' }];

  it('sums the kit against the Strength-based capacity', () => {
    const { state } = start(ctx, { party, seed: 'carry' });
    const [investigator, fighter] = state.party;
    const i = carryState(ctx, investigator!);
    expect(i.enabled).toBe(true);
    expect(i.unit).toBe('kg');
    expect(i.capacity).toBe(carry.base + carry.perPoint * 40); // STR 40 → 15 kg
    expect(i.load).toBe(1 + 0.12 + 2 + 0.3 + 1.5); // revolver, 12 cartridges, wool coat, lockpick set, lantern
    expect(i.overloaded).toBe(false);
    expect(carryState(ctx, fighter!).capacity).toBe(carry.base + carry.perPoint * 70);
  });

  it('applies the penalty only while overloaded, and names it in the breakdown', () => {
    const { state } = start(ctx, { party, seed: 'carry' });
    const c = state.party[0]!;
    const before = effectiveSkill(ctx, state, c, 'athletics').value;
    addItem(ctx, state, c, 'wool-coat', 6); // 12 kg on top of 4.8
    expect(carryState(ctx, c).overloaded).toBe(true);
    const over = effectiveSkill(ctx, state, c, 'athletics');
    expect(over.value).toBe(before - 20);
    expect(over.breakdown.some((l) => l.label === carry.overloaded)).toBe(true);
    expect(effectiveSkill(ctx, state, c, 'occultism').breakdown.some((l) => l.label === carry.overloaded)).toBe(false);
  });

  it('drop and give move weight around the party', () => {
    let { state } = start(ctx, { party, seed: 'carry' });
    const [a, b] = state.party.map((c) => c.id);
    state = giveItem(ctx, state, a!, b!, 'lantern').state;
    expect(carryState(ctx, state.party[0]!).load).toBe(1 + 0.12 + 2 + 0.3);
    expect(state.party[1]!.inventory.some((e) => e.item === 'lantern')).toBe(true);
    state = dropItem(ctx, state, b!, 'lantern').state;
    expect(state.party[1]!.inventory.some((e) => e.item === 'lantern')).toBe(false);
    expect(() => dropItem(ctx, state, b!, 'lantern')).toThrow(EngineError);
    expect(state.log.filter((e) => e.kind === 'item').length).toBe(3);
  });

  it('a universe without carry rules reports nothing', () => {
    const off = { ...ctx.universe, settings: { ...ctx.universe.settings, carry: { ...carry, enabled: false } } };
    expect(carryBudget(off, { strength: 40 }, [{ item: 'wool-coat', quantity: 3 }])).toMatchObject({ enabled: false, load: 0, capacity: 0, overloaded: false });
  });
});
