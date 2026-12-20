import { Component, computed, inject } from '@angular/core';
import { assetUrl } from '../content/assets';
import { ContentService } from '../content/content.service';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import { GameSessionService } from '../session/game-session.service';
import { TipDirective } from '../tip/tip.directive';
import { fraction, sellKey } from './trade-basket';
import { TradeService } from './trade.service';

/**
 * The trade laid over the room's painting (design bible 06 "Trade"): the merchant's goods on one
 * side, what the party carries on the other. A click puts one piece into the basket, the minus
 * takes it back; a thing the merchant will not take says why on its tile.
 */
@Component({
  selector: 'app-trade-table',
  imports: [TextPipe, UiPipe, TipDirective],
  template: `
    @if (trade.view(); as v) {
      <div class="trade-table">
        <section class="trade-col" [attr.aria-label]="'trade.goods' | ui">
          <header class="trade-head"><strong>{{ 'trade.goods' | ui }}</strong></header>
          <div class="trade-tiles">
            @for (g of v.goods; track g.item) {
              <div class="ware trade-tile" [class.picked]="bought(g.item) > 0" [class.off]="g.left === 0">
                <button type="button" class="trade-pick" [disabled]="g.left === 0" [appTip]="{ kind: 'item', id: g.item }" (click)="trade.buy(g.item, 1, g.left)">
                  @if (icon(g.item); as i) { <img class="ware-icon" [src]="i" alt="" /> } @else { <span class="ware-icon"></span> }
                  <span class="ware-body">
                    <strong>{{ session.itemName(g.item) | t }}@if (g.pieces > 1) { ×{{ g.pieces }} }</strong>
                    <span class="muted small">
                      @if (g.left === 0) { {{ 'trade.soldOut' | ui }} } @else if (g.left !== undefined) { {{ 'trade.left' | ui: { n: g.left } }} }
                    </span>
                  </span>
                  <span class="ware-price">{{ session.moneyText(g.price) }}</span>
                </button>
                @if (bought(g.item); as n) {
                  <span class="trade-count">{{ n }}×</span>
                  <button type="button" class="trade-less" [attr.aria-label]="'trade.less' | ui" (click)="trade.buy(g.item, -1)">−</button>
                }
              </div>
            } @empty {
              <span class="muted small">{{ 'trade.nothingForSale' | ui }}</span>
            }
          </div>
        </section>
        <section class="trade-col" [attr.aria-label]="'trade.pack' | ui">
          <header class="trade-head"><strong>{{ 'trade.pack' | ui }}</strong></header>
          <div class="trade-tiles">
            @for (m of packs(); track m.who) {
              <span class="muted small trade-owner">{{ session.characterName(m.who) | t }}</span>
              @for (p of m.rows; track p.item) {
                <div class="ware trade-tile" [class.picked]="sold(m.who, p.item) > 0" [class.off]="p.price === undefined">
                  <button type="button" class="trade-pick" [disabled]="p.price === undefined" [appTip]="{ kind: 'item', id: p.item }" (click)="trade.sell(m.who, p.item, 1, p.quantity)">
                    @if (icon(p.item); as i) { <img class="ware-icon" [src]="i" alt="" /> } @else { <span class="ware-icon"></span> }
                    <span class="ware-body">
                      <strong>{{ session.itemName(p.item) | t }}@if (p.quantity > 1) { ×{{ p.quantity }} }</strong>
                      <span class="muted small">
                        @if (p.refused === 'kind') { {{ 'trade.refusedKind' | ui }} } @else if (p.refused) { {{ 'trade.unsellable' | ui }} } @else if (p.equipped) { {{ 'trade.worn' | ui }} }
                      </span>
                    </span>
                    @if (p.price !== undefined) { <span class="ware-price">{{ session.moneyText(price(p.price)) }}@if (p.quantity > 1) { <span class="muted">{{ 'trade.each' | ui }}</span> }</span> }
                  </button>
                  @if (sold(m.who, p.item); as n) {
                    <span class="trade-count">{{ n }}×</span>
                    <button type="button" class="trade-less" [attr.aria-label]="'trade.less' | ui" (click)="trade.sell(m.who, p.item, -1, p.quantity)">−</button>
                  }
                </div>
              }
            } @empty {
              <span class="muted small">{{ 'party.empty' | ui }}</span>
            }
          </div>
        </section>
        <footer class="trade-foot">
          <span>{{ 'trade.yourMoney' | ui: { sum: session.moneyText(v.money) } }}</span>
          @if (v.purse !== undefined) { <span>{{ 'trade.merchantMoney' | ui: { sum: session.moneyText(v.purse) } }}</span> }
        </footer>
      </div>
    }
  `,
})
export class TradeTable {
  protected readonly trade = inject(TradeService);
  protected readonly session = inject(GameSessionService);
  private readonly content = inject(ContentService);
  protected readonly price = fraction;

  /** The party's things by member, one row per kind of item: two knives are one row of two. */
  protected readonly packs = computed(() => {
    const rows = this.trade.view()?.pack ?? [];
    const members = [...new Set(rows.map((r) => r.who))];
    return members.map((who) => {
      const merged = new Map<string, (typeof rows)[number]>();
      for (const r of rows.filter((x) => x.who === who)) {
        const had = merged.get(r.item);
        merged.set(r.item, had ? { ...had, quantity: had.quantity + r.quantity, equipped: had.equipped || r.equipped } : r);
      }
      return { who, rows: [...merged.values()] };
    });
  });

  protected bought(item: string): number {
    return this.trade.counts().buy[item] ?? 0;
  }

  protected sold(who: string, item: string): number {
    return this.trade.counts().sell[sellKey(who, item)] ?? 0;
  }

  protected icon(item: string): string | undefined {
    return assetUrl(this.content.universeDir(), this.session.ctx()?.items.get(item)?.image);
  }
}
