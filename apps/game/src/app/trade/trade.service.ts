import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { GameSessionService } from '../session/game-session.service';
import { EMPTY_BASKET, blocking, nudge, sellKey, toBasket, type BasketCounts } from './trade-basket';

/**
 * The basket of the open trade (design bible 06 "Trade"). The table over the painting fills it,
 * the merchant's panel prices it and strikes the deal; both read it from here. It empties when
 * the trade closes or another merchant opens.
 */
@Injectable({ providedIn: 'root' })
export class TradeService {
  private readonly session = inject(GameSessionService);
  readonly view = this.session.trade;
  readonly counts = signal<BasketCounts>(EMPTY_BASKET);
  /** Who takes what is bought; the leader when nobody was picked. */
  readonly receiver = signal<string | undefined>(undefined);

  readonly quote = computed(() => this.session.tradeQuote(toBasket(this.counts())));
  readonly empty = computed(() => Object.keys(this.counts().buy).length + Object.keys(this.counts().sell).length === 0);
  readonly issue = computed(() => blocking(this.quote()?.issues ?? []));

  constructor() {
    effect(() => {
      this.view()?.merchant;
      this.counts.set(EMPTY_BASKET);
    });
  }

  buy(item: string, by: number, max?: number): void {
    this.counts.update((c) => ({ ...c, buy: nudge(c.buy, item, by, max) }));
  }

  sell(who: string, item: string, by: number, max: number): void {
    this.counts.update((c) => ({ ...c, sell: nudge(c.sell, sellKey(who, item), by, max) }));
  }

  clear(): void {
    this.counts.set(EMPTY_BASKET);
  }

  strike(): void {
    if (this.session.strikeDeal(toBasket(this.counts()), this.receiver())) this.clear();
  }

  leave(): void {
    this.session.leaveTrade();
  }
}
