import { describe, expect, it } from 'vitest';
import { applyEffects, evaluate, start } from '../src/index.js';
import { cond, fx, loadExample } from './helpers.js';

// Money in play: a `money` condition reads the actor's purse or the party's, a `changeMoney`
// effect fills and empties purses and never takes one below zero.
const ctx = loadExample();
const party = [{ archetype: 'investigator', main: true }, { archetype: 'fighter' }];

function begin(a: number, b: number) {
  const { state } = start(ctx, { party, seed: 'money' });
  state.party[0]!.money = a;
  state.party[1]!.money = b;
  return state;
}

describe('money', () => {
  it('a condition reads the actor or the whole party', () => {
    const state = begin(2, 5);
    const [a, b] = state.party.map((c) => c.id);
    expect(evaluate(ctx, state, cond({ money: 'party', gte: 7 }))).toBe(true);
    expect(evaluate(ctx, state, cond({ money: 'party', gte: 8 }))).toBe(false);
    expect(evaluate(ctx, state, cond({ money: 'actor', gte: 5 }), { actorId: a })).toBe(false);
    expect(evaluate(ctx, state, cond({ money: 'actor', gte: 5 }), { actorId: b })).toBe(true);
  });

  it('a gain goes to the actor, or to the leader for the party', () => {
    const state = begin(2, 5);
    const b = state.party[1]!.id;
    applyEffects(ctx, state, fx({ type: 'changeMoney', delta: 4 }), { actorId: b });
    applyEffects(ctx, state, fx({ type: 'changeMoney', delta: 1, who: 'party' }), { actorId: b });
    expect(state.party.map((c) => c.money)).toEqual([3, 9]);
    expect(state.log.filter((e) => e.kind === 'money')).toEqual([
      expect.objectContaining({ who: b, delta: 4, current: 9 }),
      expect.objectContaining({ who: state.party[0]!.id, delta: 1, current: 3 }),
    ]);
  });

  it('a cost comes from the actor alone, or from the actor first and then the others', () => {
    const state = begin(2, 5);
    const a = state.party[0]!.id;
    applyEffects(ctx, state, fx({ type: 'changeMoney', delta: -4, who: 'party' }), { actorId: a });
    expect(state.party.map((c) => c.money)).toEqual([0, 3]);
    applyEffects(ctx, state, fx({ type: 'changeMoney', delta: -4 }), { actorId: a });
    expect(state.party.map((c) => c.money)).toEqual([0, 3]);
    applyEffects(ctx, state, fx({ type: 'changeMoney', delta: -10, who: 'party' }), { actorId: a });
    expect(state.party.map((c) => c.money)).toEqual([0, 0]);
  });

  it('does nothing and is never true in a universe without money', () => {
    const bare = { ...ctx, universe: { ...ctx.universe, settings: { ...ctx.universe.settings, money: { enabled: false, currency: '' } } } };
    const state = begin(2, 5);
    expect(evaluate(bare, state, cond({ money: 'party', gte: 1 }))).toBe(false);
    applyEffects(bare, state, fx({ type: 'changeMoney', delta: 4 }));
    expect(state.party.map((c) => c.money)).toEqual([2, 5]);
    expect(state.log.at(-1)).toMatchObject({ kind: 'warning' });
  });
});
