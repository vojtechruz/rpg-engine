import { describe, expect, it } from 'vitest';
import { applyEffects, dialogueChoose, interact, leaveTrade, start, trade, tradeQuote, tradeView, type GameState } from '../src/index.js';
import { fx, loadExample } from './helpers.js';

// A merchant (the Kingsport shopkeeper): sells packs for the items' prices, takes back only some
// kinds of things for half, pays out of a small purse, and rounds only the balance of a deal.
const ctx = loadExample();
const party = [{ archetype: 'investigator', main: true }, { archetype: 'fighter' }];

function open(money = 10): GameState {
  const { state } = start(ctx, { party, seed: 'trade' });
  for (const c of state.party) {
    c.inventory = [];
    c.money = 0;
  }
  state.party[0]!.money = money;
  applyEffects(ctx, state, fx({ type: 'startTrade', merchant: 'grocer' }));
  return state;
}

const give = (state: GameState, item: string, quantity = 1) => applyEffects(ctx, state, fx({ type: 'addItem', item, quantity, who: 'party' }));
const carried = (state: GameState, item: string) => state.party.flatMap((c) => c.inventory).filter((e) => e.item === item).reduce((n, e) => n + e.quantity, 0);
const money = (state: GameState) => state.party.reduce((n, c) => n + (c.money ?? 0), 0);

describe('trade', () => {
  it('sells a pack for the item\'s price and puts the money in the merchant\'s purse', () => {
    const state = open(10);
    const who = state.party[1]!.id;
    const after = trade(ctx, state, { buy: [{ item: 'cartridges', quantity: 1 }, { item: 'whisky', quantity: 2 }] }, who).state;
    // One purchase of cartridges is a box of twelve; they go to the member named.
    expect(after.party[1]!.inventory.find((e) => e.item === 'cartridges')?.quantity).toBe(12);
    expect(carried(after, 'whisky')).toBe(2);
    expect(money(after)).toBe(5);
    expect(after.merchants?.['grocer']).toEqual({ purse: 11, sold: { cartridges: 1, whisky: 2 } });
    expect(after.log.at(-2)).toMatchObject({ kind: 'trade', merchant: 'grocer', paid: 5 });
  });

  it('rounds the balance of a deal, not each thing in it', () => {
    const state = open(10);
    give(state, 'bandage', 3);
    const me = state.party[0]!.id;
    // One bandage is worth half a dollar: alone it goes for nothing, and it can still be sold.
    expect(tradeQuote(ctx, state, { sell: [{ who: me, item: 'bandage', quantity: 1 }] })).toMatchObject({ sell: 0.5, balance: 0, issues: [] });
    // Two make a dollar, three a dollar and a half that pays out as one.
    expect(tradeQuote(ctx, state, { sell: [{ who: me, item: 'bandage', quantity: 2 }] }).balance).toBe(-1);
    expect(tradeQuote(ctx, state, { sell: [{ who: me, item: 'bandage', quantity: 3 }] }).balance).toBe(-1);
    // Against a purchase the halves count: whisky for two less a bandage is a dollar and a half, paid as two.
    const mixed = { buy: [{ item: 'whisky', quantity: 1 }], sell: [{ who: me, item: 'bandage', quantity: 1 }] };
    expect(tradeQuote(ctx, state, mixed)).toMatchObject({ buy: 2, sell: 0.5, balance: 2 });
    const after = trade(ctx, state, mixed).state;
    expect([money(after), carried(after, 'bandage'), carried(after, 'whisky')]).toEqual([8, 2, 1]);
  });

  it('takes only the kinds of things the merchant deals in', () => {
    const state = open();
    give(state, 'revolver');
    give(state, 'study-key');
    give(state, 'lantern');
    const me = state.party[0]!.id;
    expect(tradeQuote(ctx, state, { sell: [{ who: me, item: 'revolver', quantity: 1 }] }).issues).toEqual([{ kind: 'not-bought', item: 'revolver' }]);
    expect(() => trade(ctx, state, { sell: [{ who: me, item: 'revolver', quantity: 1 }] })).toThrow(/not-bought/);
    const pack = tradeView(ctx, state)!.pack;
    expect(pack.find((p) => p.item === 'revolver')).toMatchObject({ refused: 'kind' });
    expect(pack.find((p) => p.item === 'study-key')).toMatchObject({ refused: 'unsellable' });
    expect(pack.find((p) => p.item === 'lantern')).toMatchObject({ price: 2.5 });
  });

  it('stops buying when the merchant\'s purse is empty and selling when the shelf is', () => {
    const state = open(0);
    give(state, 'lantern', 3);
    const me = state.party[0]!.id;
    // Three lanterns are seven and a half; the till holds six.
    expect(tradeQuote(ctx, state, { sell: [{ who: me, item: 'lantern', quantity: 3 }] }).issues).toEqual([{ kind: 'merchant-short', need: 7, have: 6 }]);
    const after = trade(ctx, state, { sell: [{ who: me, item: 'lantern', quantity: 2 }] }).state;
    expect([money(after), after.merchants?.['grocer']?.purse]).toEqual([5, 1]);
    expect(tradeQuote(ctx, after, { buy: [{ item: 'cartridges', quantity: 4 }] }).issues).toEqual([{ kind: 'out-of-stock', item: 'cartridges', left: 3 }]);
    expect(tradeQuote(ctx, after, { buy: [{ item: 'whisky', quantity: 3 }] }).issues).toEqual([{ kind: 'party-short', need: 6, have: 5 }]);
    expect(tradeQuote(ctx, after, {}).issues).toEqual([{ kind: 'empty' }]);
  });

  it('opens from a conversation and comes back to the node it left', () => {
    const { state } = start(ctx, { party, seed: 'trade' });
    state.locationId = 'general-store';
    const talking = interact(ctx, state, 'counter').state;
    expect(talking.pending).toMatchObject({ type: 'dialogue', dialogue: 'shopkeeper', node: 'counter' });
    const trading = dialogueChoose(ctx, talking, 0).state;
    expect(trading.pending).toEqual({ type: 'trade', merchant: 'grocer', clue: 'counter', dialogue: { dialogue: 'shopkeeper', node: 'counter' } });
    const lines = trading.log.length;
    const back = leaveTrade(ctx, trading).state;
    expect(back.pending).toEqual({ type: 'dialogue', dialogue: 'shopkeeper', node: 'counter', clue: 'counter' });
    // Coming back says nothing again: the node's line was already read.
    expect(back.log.length).toBe(lines);
  });
});
