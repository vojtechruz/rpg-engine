import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadScenario, loadUniverse } from '@rpg-engine/content-schema/node';
import { createContext, shortfall, start } from '../src/index.js';

// What a failed condition is short of: the reason line under a greyed option.
const root = resolve(import.meta.dirname, '../../../content');
const universe = loadUniverse(resolve(root, 'universes/lovecraft')).data!;
const scenario = loadScenario(resolve(root, 'campaigns/missing-scholar/scenarios/the-missing-scholar'), universe).data!;
const ctx = createContext(universe, scenario);

function fresh() {
  const { state } = start(ctx, { party: [{ archetype: 'fighter', main: true }, { archetype: 'investigator' }] });
  for (const c of state.party) c.money = 1;
  return state;
}
const skill = universe.skills[0]!.id;

describe('shortfall', () => {
  it('is undefined for a condition that holds', () => {
    expect(shortfall(ctx, fresh(), { money: 'party', gte: 2 })).toBeUndefined();
    expect(shortfall(ctx, fresh(), undefined)).toBeUndefined();
  });

  it('counts the whole party`s money, or only the actor`s', () => {
    const state = fresh();
    expect(shortfall(ctx, state, { money: 'party', gte: 3 })).toEqual({ kind: 'money', need: 3, have: 2 });
    expect(shortfall(ctx, state, { money: 'actor', gte: 2 }, { actorId: state.party[1]!.id })).toEqual({ kind: 'money', need: 2, have: 1 });
  });

  it('names a missing item, but not an item that must be absent', () => {
    const state = fresh();
    expect(shortfall(ctx, state, { item: 'no-such-thing', who: 'party', present: true })).toEqual({ kind: 'item', item: 'no-such-thing' });
    const carried = state.party.flatMap((c) => c.inventory)[0]!.item;
    expect(shortfall(ctx, state, { item: carried, who: 'party', present: false })).toBeUndefined();
  });

  it('gives the party`s best value for a skill below its threshold', () => {
    const state = fresh();
    const best = Math.max(...state.party.map((c) => c.skills[skill] ?? 0));
    expect(shortfall(ctx, state, { skill, who: 'party-best', gte: best + 10 })).toEqual({ kind: 'skill', id: skill, need: best + 10, have: best });
  });

  it('finds the first nameable part of `all` and gives up on flags', () => {
    const state = fresh();
    expect(shortfall(ctx, state, { all: [{ flag: 'never-set', value: true }, { money: 'party', gte: 9 }] })).toEqual({ kind: 'money', need: 9, have: 2 });
    expect(shortfall(ctx, state, { flag: 'never-set', value: true })).toBeUndefined();
  });
});
