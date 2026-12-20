import type { TradeBasket, TradeIssue } from '@rpg-engine/core';

/** The basket as the screen keeps it: counts by item for the goods, by `who\nitem` for the party's things. */
export interface BasketCounts {
  buy: Record<string, number>;
  sell: Record<string, number>;
}

export const EMPTY_BASKET: BasketCounts = { buy: {}, sell: {} };

export const sellKey = (who: string, item: string): string => `${who}\n${item}`;

/** One more or one less of something in the basket, never below zero nor above `max`. */
export function nudge(counts: Record<string, number>, key: string, by: number, max = Infinity): Record<string, number> {
  const next = Math.max(0, Math.min(max, (counts[key] ?? 0) + by));
  const { [key]: _, ...rest } = counts;
  return next > 0 ? { ...rest, [key]: next } : rest;
}

/** The basket in the engine's shape. */
export function toBasket(counts: BasketCounts): TradeBasket {
  return {
    buy: Object.entries(counts.buy).map(([item, quantity]) => ({ item, quantity })),
    sell: Object.entries(counts.sell).map(([key, quantity]) => {
      const [who = '', item = ''] = key.split('\n');
      return { who, item, quantity };
    }),
  };
}

/** A fraction of money as the tiles write it: whole when it is whole, else to the quarter or the hundredth. */
export function fraction(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100).replace('.', ',');
}

/** The issue the panel names: an empty basket is not a fault, and of the rest the first counts. */
export function blocking(issues: readonly TradeIssue[]): TradeIssue | undefined {
  return issues.find((i) => i.kind !== 'empty');
}
