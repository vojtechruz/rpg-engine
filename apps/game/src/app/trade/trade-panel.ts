import { Component, computed, inject } from '@angular/core';
import { AssetImage } from '../content/asset-image';
import { assetUrl } from '../content/assets';
import { ContentService } from '../content/content.service';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import { GameSessionService } from '../session/game-session.service';
import { fraction } from './trade-basket';
import { TradeService } from './trade.service';

/**
 * The merchant's side of a trade, in the place and the shape of a conversation's panel (design
 * bible 06 "Trade"): who it is, what they say, what the basket comes to, and the numbered
 * options that strike the deal or leave.
 */
@Component({
  selector: 'app-trade-panel',
  imports: [TextPipe, UiPipe, AssetImage],
  template: `
    @if (trade.view(); as v) {
      <div class="panel focus trade-panel">
        <div class="row between">
          <span class="row gap">
            @if (v.npc.portrait; as p) { <app-asset-image class="portrait npc" [src]="asset(p)" [alt]="v.npc.name | t" /> }
            <strong>{{ v.npc.name | t }}</strong>
          </span>
          <span class="muted small">{{ 'loc.trade' | ui }}</span>
        </div>
        @if ((trade.struck() ? (v.dealText ?? v.greeting) : v.greeting); as g) { <p>{{ g | t }}</p> }
        @if (trade.quote(); as q) {
          @if (!trade.empty()) {
            <dl class="trade-sum">
              @if (q.buy > 0) { <div><dt>{{ 'trade.buying' | ui }}</dt><dd>{{ session.moneyText(q.buy) }}</dd></div> }
              @if (q.sell > 0) { <div><dt>{{ 'trade.selling' | ui }}</dt><dd>{{ money(q.sell) }}</dd></div> }
              <div class="total">
                <dt>{{ (q.balance > 0 ? 'trade.youPay' : q.balance < 0 ? 'trade.youGet' : 'trade.even') | ui }}</dt>
                <dd>{{ session.moneyText(q.balance < 0 ? -q.balance : q.balance) }}</dd>
              </div>
            </dl>
            @if (q.buy > 0 && members().length > 1) {
              <div class="trade-for">
                <span class="muted small">{{ 'trade.for' | ui }}</span>
                @for (m of members(); track m.id) {
                  <button type="button" class="chip" [class.active]="receiver() === m.id" [attr.aria-pressed]="receiver() === m.id" (click)="trade.receiver.set(m.id)">{{ m.name | t }}</button>
                }
              </div>
            }
          } @else {
            <p class="muted small">{{ 'trade.hint' | ui }}</p>
          }
        }
        <button type="button" class="btn opt" [disabled]="trade.empty() || !!trade.issue()" (click)="trade.strike()">
          <span class="opt-text">
            <span>{{ 'trade.strike' | ui }}</span>
            @if (trade.issue(); as i) {
              <span class="why-not">
                @switch (i.kind) {
                  @case ('party-short') { {{ 'why.money' | ui: { need: session.moneyText(i.need), have: session.moneyText(i.have) } }} }
                  @case ('merchant-short') { {{ 'trade.merchantShort' | ui: { have: session.moneyText(i.have) } }} }
                  @case ('out-of-stock') { {{ 'trade.outOfStock' | ui: { item: (session.itemName(i.item) | t), n: i.left } }} }
                  @default { {{ 'trade.cannot' | ui }} }
                }
              </span>
            }
          </span>
        </button>
        @if (!trade.empty()) { <button type="button" class="btn opt" (click)="trade.clear()">{{ 'trade.clear' | ui }}</button> }
        <button type="button" class="btn opt leave" (click)="trade.leave()">{{ (v.fromDialogue ? 'trade.backToTalk' : 'trade.leave') | ui }}</button>
      </div>
    }
  `,
})
export class TradePanel {
  protected readonly trade = inject(TradeService);
  protected readonly session = inject(GameSessionService);
  private readonly content = inject(ContentService);

  protected readonly members = computed(() => (this.session.state()?.party ?? []).filter((c) => !c.down));
  protected readonly receiver = computed(() => this.trade.receiver() ?? this.members()[0]?.id);

  protected asset(path: string): string | undefined {
    return assetUrl(this.content.scenarioDir(), path);
  }

  /** A sum of fractions with the currency sign. */
  protected money(n: number): string {
    return this.session.moneyText(fraction(n));
  }
}
