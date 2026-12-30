import { Component, computed, inject } from '@angular/core';
import type { Enemy, LocalizedText } from '@rpg-engine/content-schema';
import { AssetImage } from '../content/asset-image';
import { assetUrl, served } from '../content/assets';
import { ContentService } from '../content/content.service';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import { GameSessionService } from '../session/game-session.service';
import { DigitKeys } from '../shell/digit-keys';
import { barState } from '../theme/bar-state';
import { TipDirective } from '../tip/tip.directive';

/**
 * After a fight (design bible 06, "After the fight"): one short screen between the fight and the
 * room. It says how it ended, who fell and who only lies knocked out, how the party stands, what was picked up at once and what
 * stays lying in the room. Looking the fallen over and searching them is done in the room, on
 * their remains; nothing is decided here, and one option leads back.
 */
@Component({
  selector: 'app-aftermath-view',
  imports: [TextPipe, UiPipe, AssetImage, DigitKeys, TipDirective],
  host: { '(document:keydown.enter)': 'leave($event)' },
  template: `
    @if (session.aftermath(); as a) {
      <div class="combat-stage aftermath" [style.background-image]="stageImage()" appDigitKeys>
        <div class="panel focus aftermath-card">
          <header class="stack">
            <span class="small-caps muted">{{ 'combat.title' | ui }} · {{ session.location()?.name | t }} · {{ 'after.rounds' | ui: { n: a.rounds } }}</span>
            <h1 class="title">{{ (a.result === 'victory' ? 'after.victory' : 'after.fled') | ui }}</h1>
          </header>

          @if (fallen().length > 0) {
            <section class="stack">
              <strong>{{ 'after.fallen' | ui }}</strong>
              <div class="row gap wrap">
                @for (f of fallen(); track f.enemy.id) {
                  <span class="aftermath-foe" [class.stays]="f.stays" [appTip]="{ kind: 'enemy', id: f.enemy.id }">
                    <app-asset-image class="portrait enemy" [src]="f.image" alt="" />
                    <span>{{ f.enemy.name | t }}@if (f.count > 1) { ×{{ f.count }} }</span>
                  </span>
                }
              </div>
            </section>
          }

          <section class="stack">
            <strong>{{ 'after.party' | ui }}</strong>
            @for (c of session.party(); track c.id) {
              <div class="aftermath-member" [class.down]="c.down">
                <span class="row gap wrap">
                  <strong>{{ c.name | t }}</strong>
                  @if (c.down) { <span class="tag">{{ 'common.down' | ui }}</span> }
                  @for (id of c.conditions; track id) { <span class="tag" [appTip]="{ kind: 'condition', id }">{{ conditionName(id) | t }}</span> }
                </span>
                @for (r of session.universe()?.resources ?? []; track r.id) {
                  <span class="aftermath-res small">
                    <span class="muted">{{ r.name | t }} {{ c.resources[r.id]?.current }}/{{ c.resources[r.id]?.max }}</span>
                    <span [class]="'bar ' + barState(c.resources[r.id]?.current ?? 0, c.resources[r.id]?.max ?? 0)"><span class="fill" [style.width.%]="share(c.resources[r.id])"></span></span>
                  </span>
                }
              </div>
            }
          </section>

          @if (a.loot.length + a.recovered.length > 0) {
            <section class="stack">
              <strong>{{ 'after.picked' | ui }}</strong>
              @for (l of a.recovered; track $index) {
                <span class="small">{{ session.itemName(l.item) | t }}@if (l.quantity > 1) { ×{{ l.quantity }} } · {{ 'after.recovered' | ui }} · <span class="muted">{{ session.characterName(l.who) | t }}</span></span>
              }
              @for (l of a.loot; track $index) {
                <span class="small">{{ session.itemName(l.item) | t }}@if (l.quantity > 1) { ×{{ l.quantity }} } · <span class="muted">{{ session.characterName(l.who) | t }}</span></span>
              }
            </section>
          }

          @if (left().length > 0) {
            <section class="stack">
              <strong>{{ 'after.left' | ui }}</strong>
              <span class="small">@for (r of left(); track r.id; let last = $last) {{{ r.label | t }}@if (r.count > 1) { ×{{ r.count }} }@if (!last) {, }}</span>
              <span class="muted small">{{ 'after.leftHint' | ui }}</span>
            </section>
          }

          @if (out().length > 0) {
            <section class="stack">
              <strong>{{ 'after.out' | ui }}</strong>
              <div class="row gap wrap">
                @for (r of out(); track r.id) {
                  <span class="aftermath-foe stays" [appTip]="{ kind: 'enemy', id: r.enemy }">
                    <app-asset-image class="portrait enemy" [src]="r.image" alt="" />
                    <span>{{ r.label | t }}@if (r.count > 1) { ×{{ r.count }} }</span>
                  </span>
                }
              </div>
              <span class="muted small">{{ 'after.outHint' | ui }}</span>
            </section>
          }

          <div class="actions">
            <button type="button" class="btn opt" (click)="session.dismissAftermath()">
              <span>{{ 'clue.back' | ui: { place: (session.location()?.name | t) } }}</span><span class="muted small"><kbd>Enter</kbd></span>
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class AftermathView {
  protected readonly barState = barState;
  protected readonly session = inject(GameSessionService);
  private readonly content = inject(ContentService);

  /** The painting of the place the fight was in, dimmed as during the fight. */
  protected readonly stageImage = computed(() => {
    const plain = this.session.locationThumb();
    const url = plain === undefined ? undefined : served(plain);
    return url ? `url("${url}")` : null;
  });

  /** The enemy kinds that fell, with how many and whether they stay in the room. */
  protected readonly fallen = computed(() => {
    const a = this.session.aftermath();
    const ctx = this.session.ctx();
    if (!a || !ctx) return [];
    const stays = new Set([...this.left(), ...this.out()].map((r) => r.enemy));
    return a.fallen.flatMap((f) => {
      const enemy = ctx.enemies.get(f.enemy);
      return enemy ? [{ enemy, count: f.count, stays: stays.has(enemy.id), image: this.image(enemy) }] : [];
    });
  });

  /** What the fight left lying in the room. */
  protected readonly left = computed(() => {
    const a = this.session.aftermath();
    if (!a) return [];
    return this.named(a.remains.filter((id) => !(a.out ?? []).includes(id)), false);
  });

  /** Those the fight left knocked out: alive, to be decided on in the room. */
  protected readonly out = computed(() => {
    const ctx = this.session.ctx();
    return this.named(this.session.aftermath()?.out ?? [], true).map((r) => {
      const enemy = ctx?.enemies.get(r.enemy);
      return { ...r, image: enemy ? this.image(enemy) : undefined };
    });
  });

  /** Every one of the fallen lies there on its own; the card names a kind once, with how many. */
  private named(ids: string[], alive: boolean): { id: string; enemy: string; label: LocalizedText; count: number }[] {
    const ctx = this.session.ctx();
    const remains = this.session.state()?.remains ?? [];
    if (!ctx) return [];
    const out: { id: string; enemy: string; label: LocalizedText; count: number }[] = [];
    for (const id of ids) {
      const r = remains.find((x) => x.id === id);
      const kind = r ? ctx.enemies.get(r.enemy) : undefined;
      const label = alive ? kind?.name : kind?.remains?.label;
      if (!r || label === undefined) continue;
      const same = out.find((x) => x.enemy === r.enemy);
      if (same) same.count += r.count;
      else out.push({ id, enemy: r.enemy, label, count: r.count });
    }
    return out;
  }

  private image(enemy: Enemy): string | undefined {
    return assetUrl(this.content.universeDir(), enemy.image);
  }

  protected share(r: { current: number; max: number } | undefined): number {
    return r && r.max > 0 ? (r.current / r.max) * 100 : 0;
  }

  protected conditionName(id: string) {
    return this.session.universe()?.conditions.find((c) => c.id === id)?.name ?? id;
  }

  protected leave(event: Event): void {
    if (event.defaultPrevented || !this.session.aftermath()) return;
    event.preventDefault();
    this.session.dismissAftermath();
  }
}
