import type { Item, LocalizedText, Merchant } from '@rpg-engine/content-schema';
import { unload } from './ammo.js';
import { findCharacter } from './condition.js';
import type { EngineContext } from './context.js';
import { EngineError, addItem, changeMoney, extendClueRecord, leader, log, removeItem, setClueState } from './effects.js';
import type { ActionResult } from './actions.js';
import type { GameState, MerchantState } from './state.js';

/** What the party wants from one deal: packs of the merchant's goods, and pieces out of its own packs. */
export interface TradeBasket {
  buy?: { item: string; quantity: number }[] | undefined;
  sell?: { who: string; item: string; quantity: number }[] | undefined;
}

export type TradeIssue =
  /** Nothing in the basket. */
  | { kind: 'empty' }
  /** The merchant does not sell the item, or has fewer left than asked. */
  | { kind: 'not-sold'; item: string }
  | { kind: 'out-of-stock'; item: string; left: number }
  /** The merchant does not take the item (its kind, no price, a clue). */
  | { kind: 'not-bought'; item: string }
  /** The character does not carry that many. */
  | { kind: 'no-item'; who: string; item: string }
  /** The party cannot pay the balance. */
  | { kind: 'party-short'; need: number; have: number }
  /** The merchant's purse does not cover the balance. */
  | { kind: 'merchant-short'; need: number; have: number };

export interface TradeQuote {
  /** What the goods cost, whole. */
  buy: number;
  /** What the merchant gives for the party's things: a sum of fractions, not rounded. */
  sell: number;
  /** What changes hands, whole: above zero the party pays, below zero the merchant does. Only this is rounded, in the merchant's favour. */
  balance: number;
  issues: TradeIssue[];
}

function pending(state: GameState) {
  const p = state.pending;
  if (!p || p.type !== 'trade') throw new EngineError('no-trade', 'no trade is open');
  return p;
}

function merchantOf(ctx: EngineContext, id: string): Merchant {
  const merchant = ctx.merchants.get(id);
  if (!merchant) throw new EngineError('unknown-merchant', `unknown merchant ${id}`);
  return merchant;
}

/** The merchant's purse and what it has sold so far in this scenario; made on first use. */
export function merchantState(ctx: EngineContext, state: GameState, id: string): MerchantState {
  const all = (state.merchants ??= {});
  return (all[id] ??= { purse: merchantOf(ctx, id).buys?.purse ?? 0, sold: {} });
}

/** How many purchases of an item the merchant has left; undefined when there is always more. */
function stockLeft(merchant: Merchant, ms: MerchantState | undefined, item: string): number | undefined {
  const stock = merchant.sells.find((g) => g.item === item)?.stock;
  return stock === undefined ? undefined : Math.max(0, stock - (ms?.sold[item] ?? 0));
}

/**
 * What the merchant gives for one piece of an item, as a fraction of money (a price is for a
 * pack, a piece is its share); undefined when the merchant does not take it.
 */
export function sellPrice(merchant: Merchant, item: Item | undefined): number | undefined {
  const buys = merchant.buys;
  if (!buys || !item || item.price === undefined || item.kind === 'clue' || !buys.kinds.includes(item.kind)) return undefined;
  return (item.price / item.packOf) * buys.ratio;
}

const partyMoney = (state: GameState): number => state.party.reduce((sum, c) => sum + (c.money ?? 0), 0);

/** Thousandths are as fine as a price gets; this keeps a sum of fractions from landing a hair off a whole number. */
const tidy = (n: number): number => Math.round(n * 1000) / 1000;

/** Prices a basket against the open trade and says what stands in its way. Changes nothing. */
export function tradeQuote(ctx: EngineContext, state: GameState, basket: TradeBasket): TradeQuote {
  const merchant = merchantOf(ctx, pending(state).merchant);
  const ms = state.merchants?.[merchant.id];
  const issues: TradeIssue[] = [];
  let buy = 0;
  let sell = 0;
  const buying = (basket.buy ?? []).filter((b) => b.quantity > 0);
  const selling = (basket.sell ?? []).filter((s) => s.quantity > 0);
  if (buying.length === 0 && selling.length === 0) issues.push({ kind: 'empty' });

  const asked = new Map<string, number>();
  for (const b of buying) asked.set(b.item, (asked.get(b.item) ?? 0) + b.quantity);
  for (const [id, quantity] of asked) {
    const item = ctx.items.get(id);
    if (!item || item.price === undefined || !merchant.sells.some((g) => g.item === id)) {
      issues.push({ kind: 'not-sold', item: id });
      continue;
    }
    const left = stockLeft(merchant, ms, id);
    if (left !== undefined && quantity > left) issues.push({ kind: 'out-of-stock', item: id, left });
    buy += item.price * quantity;
  }

  const offered = new Map<string, number>();
  for (const s of selling) {
    const price = sellPrice(merchant, ctx.items.get(s.item));
    if (price === undefined) {
      issues.push({ kind: 'not-bought', item: s.item });
      continue;
    }
    const key = `${s.who}\n${s.item}`;
    const total = (offered.get(key) ?? 0) + s.quantity;
    offered.set(key, total);
    const carried = findCharacter(state, s.who)?.inventory.filter((e) => e.item === s.item).reduce((n, e) => n + e.quantity, 0) ?? 0;
    if (total > carried) issues.push({ kind: 'no-item', who: s.who, item: s.item });
    sell += price * s.quantity;
  }

  sell = tidy(sell);
  const net = tidy(buy - sell);
  // The balance alone is rounded, and against the party: it pays up to the whole coin and is paid down to it.
  const balance = (net >= 0 ? Math.ceil(net) : -Math.floor(-net)) || 0;
  if (balance > 0 && balance > partyMoney(state)) issues.push({ kind: 'party-short', need: balance, have: partyMoney(state) });
  const purse = ms?.purse ?? merchant.buys?.purse ?? 0;
  if (balance < 0 && -balance > purse) issues.push({ kind: 'merchant-short', need: -balance, have: purse });
  return { buy, sell, balance, issues };
}

/**
 * Strikes a deal in the open trade: the basket's goods go to `toId` (the leader when not named),
 * the party's things go to the merchant, and the balance changes hands. A basket with an issue
 * (`tradeQuote`) is refused whole.
 */
export function trade(ctx: EngineContext, input: GameState, basket: TradeBasket, toId?: string): ActionResult {
  const state = structuredClone(input);
  const from = state.log.length;
  if (state.ending !== undefined) throw new EngineError('ended', 'the scenario has ended');
  const open = pending(state);
  const merchant = merchantOf(ctx, open.merchant);
  const quote = tradeQuote(ctx, state, basket);
  const issue = quote.issues[0];
  if (issue) throw new EngineError('bad-trade', `the deal cannot be struck: ${issue.kind}`);
  const receiver = (toId !== undefined ? findCharacter(state, toId) : undefined) ?? leader(state);
  const ms = merchantState(ctx, state, merchant.id);

  const sold: { who: string; item: string; quantity: number }[] = [];
  for (const s of (basket.sell ?? []).filter((x) => x.quantity > 0)) {
    const owner = findCharacter(state, s.who)!;
    // A loaded weapon is sold empty: its rounds stay with the one who carried it.
    unload(ctx, owner, s.item);
    removeItem(state, [owner], s.item, s.quantity);
    sold.push({ who: s.who, item: s.item, quantity: s.quantity });
  }
  const bought: { item: string; quantity: number }[] = [];
  for (const b of (basket.buy ?? []).filter((x) => x.quantity > 0)) {
    const pieces = b.quantity * (ctx.items.get(b.item)?.packOf ?? 1);
    addItem(ctx, state, receiver, b.item, pieces);
    ms.sold[b.item] = (ms.sold[b.item] ?? 0) + b.quantity;
    bought.push({ item: b.item, quantity: pieces });
  }
  if (quote.balance !== 0) {
    // The receiver pays first and is paid; the rest of the party covers what that purse cannot.
    const purses = [receiver, ...state.party.filter((c) => c !== receiver)];
    changeMoney(ctx, state, purses, -quote.balance);
    ms.purse += quote.balance;
  }
  log(state, { kind: 'trade', merchant: merchant.id, bought, sold, paid: quote.balance });
  if (merchant.dealText !== undefined) log(state, { kind: 'text', text: merchant.dealText });
  extendClueRecord(state, open.clue);
  return { state, events: state.log.slice(from) };
}

/** Closes the trade: back to the dialogue node it was opened from, or out to the room. */
export function leaveTrade(_ctx: EngineContext, input: GameState): ActionResult {
  const state = structuredClone(input);
  const from = state.log.length;
  const open = pending(state);
  if (open.dialogue) {
    state.pending = { type: 'dialogue', dialogue: open.dialogue.dialogue, node: open.dialogue.node, ...(open.clue !== undefined ? { clue: open.clue } : {}) };
  } else {
    delete state.pending;
    if (open.clue !== undefined && state.clues[open.clue] !== 'resolved') setClueState(state, open.clue, 'resolved');
  }
  extendClueRecord(state, open.clue);
  return { state, events: state.log.slice(from) };
}

export interface TradeGoodView {
  item: string;
  /** For one purchase: a pack of `pieces`. */
  price: number;
  pieces: number;
  /** Purchases left; undefined when there is always more. */
  left?: number | undefined;
}

export interface TradePackView {
  who: string;
  item: string;
  quantity: number;
  equipped: boolean;
  /** What the merchant gives for one piece, unrounded; undefined when it is not taken. */
  price?: number | undefined;
  /** Why it is not taken: the merchant does not deal in such things, or nobody would pay for it. */
  refused?: 'kind' | 'unsellable' | undefined;
}

export interface TradeView {
  merchant: string;
  npc: { name: LocalizedText; portrait?: string | undefined };
  greeting?: LocalizedText | undefined;
  /** What the merchant says on a deal; the panel shows it in place of the greeting once one is struck. */
  dealText?: LocalizedText | undefined;
  /** Whether leaving goes back to a conversation. */
  fromDialogue: boolean;
  goods: TradeGoodView[];
  pack: TradePackView[];
  /** The party's purses together. */
  money: number;
  /** What the merchant can still pay out; undefined when it buys nothing. */
  purse?: number | undefined;
}

/** What the trade screen shows; undefined when no trade is open. */
export function tradeView(ctx: EngineContext, state: GameState): TradeView | undefined {
  const open = state.pending;
  if (!open || open.type !== 'trade') return undefined;
  const merchant = ctx.merchants.get(open.merchant);
  if (!merchant) return undefined;
  const ms = state.merchants?.[merchant.id];
  const goods: TradeGoodView[] = merchant.sells.flatMap((g) => {
    const item = ctx.items.get(g.item);
    if (!item || item.price === undefined) return [];
    return [{ item: g.item, price: item.price, pieces: item.packOf, left: stockLeft(merchant, ms, g.item) }];
  });
  const pack: TradePackView[] = state.party.flatMap((c) =>
    c.inventory.map((e) => {
      const item = ctx.items.get(e.item);
      const price = sellPrice(merchant, item);
      const row: TradePackView = { who: c.id, item: e.item, quantity: e.quantity, equipped: e.equipped };
      if (price !== undefined) row.price = price;
      else row.refused = !item || item.price === undefined || item.kind === 'clue' ? 'unsellable' : 'kind';
      return row;
    }),
  );
  return {
    merchant: merchant.id,
    npc: merchant.npc,
    greeting: merchant.greeting,
    dealText: merchant.dealText,
    fromDialogue: open.dialogue !== undefined,
    goods,
    pack,
    money: partyMoney(state),
    purse: merchant.buys ? (ms?.purse ?? merchant.buys.purse) : undefined,
  };
}
