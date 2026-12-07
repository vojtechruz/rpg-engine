import { Component, computed, inject, signal } from '@angular/core';
import type { Degree, LocalizedText } from '@rpg-engine/content-schema';
import type { CheckPreview, EnemyView } from '@rpg-engine/core';
import { AssetImage } from '../content/asset-image';
import { assetUrl } from '../content/assets';
import { ContentService } from '../content/content.service';
import { LanguageService } from '../content/language.service';
import { oddsText } from '../content/odds';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import { barState } from '../theme/bar-state';
import type { UiKey } from '../i18n/ui-strings';
import { GameSessionService } from '../session/game-session.service';
import { LogLinePipe } from '../session/log-line.pipe';
import { TipDirective } from '../tip/tip.directive';

/**
 * Turn-based combat: turn order, enemies to target, the acting character's
 * actions with exact odds, party status and the fight log.
 */
@Component({
  selector: 'app-combat-view',
  imports: [TextPipe, UiPipe, LogLinePipe, AssetImage, TipDirective],
  template: `
    @if (session.combatView(); as cv) {
      <div class="columns">
        <section class="main-col">
          <div class="panel row between">
            <div class="stack">
              <strong class="title">{{ 'combat.title' | ui }} · {{ session.location()?.name | t }}</strong>
              <span class="muted small">
                {{ 'combat.round' | ui: { n: cv.state.round } }} · {{ 'combat.perRound' | ui: { n: cv.combat.minutesPerRound } }}
                @if (cv.combat.mandatory) { · {{ 'combat.mandatory' | ui }} }
                @for (m of session.state()?.environment ?? []; track $index) { · {{ m.label | t }} {{ m.value }} }
              </span>
            </div>
            <div class="row gap wrap">
              @for (o of cv.order; track o.id) {
                <span class="tag" [class.acting]="o.acting" [class.down-tag]="o.down" [class.enemy-tag]="!o.party">
                  {{ o.name | t }}@if (o.guarding) { · {{ 'combat.guarding' | ui }} }@if (o.down) { · {{ 'common.down' | ui }} }
                </span>
              }
            </div>
          </div>

          <div class="cards enemies">
            @for (e of cv.enemies; track e.state.id) {
              <button
                type="button"
                class="card selectable"
                [class.selected]="targetId() === e.state.id"
                [appTip]="{ kind: 'enemy', id: e.enemy.id }"
                [disabled]="e.state.down"
                (click)="targetId.set(e.state.id)"
              >
                <app-asset-image class="portrait enemy" [src]="enemyImage(e)" [alt]="e.name | t" />
                <strong>{{ e.name | t }} @if (sameKind(e) > 1) { {{ e.state.index }} }</strong>
                <span class="small">{{ 'combat.health' | ui }} {{ e.state.health }} / {{ e.state.maxHealth }}@if (e.enemy.armor) { · {{ 'combat.armor' | ui: { n: e.enemy.armor } }} }@if (e.enemy.fleeModifier) { · {{ 'combat.fleeMod' | ui: { n: e.enemy.fleeModifier } }} }</span>
                <div [class]="'bar ' + barState(e.state.health, e.state.maxHealth)"><div class="fill" [style.width.%]="(e.state.health / e.state.maxHealth) * 100"></div></div>
                @if (e.state.down) { <span class="muted small">{{ 'common.down' | ui }}</span> }
              </button>
            }
          </div>

          @if (cv.actor; as actor) {
            <div class="panel">
              <div class="row between">
                <strong class="title">{{ actor.name | t }} · {{ 'combat.acting' | ui }}</strong>
                <span class="muted small">
                  @for (r of session.universe()?.resources ?? []; track r.id) { {{ r.name | t }} {{ actor.resources[r.id]?.current }}/{{ actor.resources[r.id]?.max }} · }
                  @for (c of actor.conditions; track c) { <span class="tag" [appTip]="{ kind: 'condition', id: c }">{{ conditionName(c) | t }}</span> }
                </span>
              </div>
              <div class="actions">
                @if (target(); as t) {
                  @for (a of t.attacks; track $index) {
                    <button type="button" class="btn left between" (click)="session.combatAttack(t.state.id, a.weapon.item?.id)">
                      <span>{{ 'combat.attack' | ui: { target: t.name | t, weapon: a.weapon.name | t } }}</span>
                      <span class="muted small">{{ odds(a.preview) }} · {{ 'combat.dmg' | ui: { n: a.damage } }}</span>
                    </button>
                  }
                } @else if (cv.canAttack) {
                  <span class="muted small">{{ 'combat.pickEnemy' | ui }}</span>
                } @else {
                  <span class="muted small">{{ 'combat.nothingToAttack' | ui }}</span>
                }
                <button type="button" class="btn left between" (click)="session.combatGuard()">
                  <span>{{ 'combat.guard' | ui }}</span><span class="muted small">{{ 'combat.guardHint' | ui: { n: guardModifier() } }}</span>
                </button>
                @for (i of cv.items; track i.item.id) {
                  <button type="button" class="btn left between" (click)="session.combatUseItem(i.item.id)">
                    <span>{{ 'combat.use' | ui: { item: i.item.name | t } }}@if (i.quantity > 1) { ×{{ i.quantity }} }</span><span class="muted small">{{ 'combat.costsTurn' | ui }}</span>
                  </button>
                }
                @for (a of cv.abilities; track a.id) {
                  <button type="button" class="btn left between" [disabled]="!a.affordable" (click)="session.combatAbility(a.id)">
                    <span>{{ a.name | t }}</span><span class="muted small">{{ 'combat.abilityCostsTurn' | ui }}</span>
                  </button>
                }
                <button type="button" class="btn left between" [disabled]="!cv.flee.allowed" (click)="session.combatFlee()">
                  <span>{{ 'combat.flee' | ui }}</span>
                  <span class="muted small">
                    @if (!cv.flee.allowed) { {{ 'combat.notAllowed' | ui }} } @else if (cv.flee.preview; as p) { {{ odds(p) }} · {{ 'combat.fleeFail' | ui }} } @else { {{ 'combat.alwaysSucceeds' | ui }} }
                  </span>
                </button>
              </div>
            </div>
          }
        </section>
        <aside class="side-col">
          <div class="panel">
            <strong>{{ 'combat.party' | ui }}</strong>
            @for (c of session.party(); track c.id) {
              <div class="row between small" [class.muted]="c.down">
                <span>{{ c.name | t }}@if (c.down) { · {{ 'common.down' | ui }} }</span>
                <span>@for (r of session.universe()?.resources ?? []; track r.id) { {{ c.resources[r.id]?.current }}/{{ c.resources[r.id]?.max }} · }</span>
              </div>
            }
          </div>
          <div class="panel grow log">
            <strong>{{ 'combat.log' | ui }}</strong>
            @for (e of recentLog(); track $index) {
              @if (e.kind === 'attack') {
                <div [class]="'check ' + e.degree">
                  <span class="small">
                    <strong>{{ session.participantName(e.attacker) | t }}</strong> → {{ session.participantName(e.target) | t }} · {{ e.weapon | t }}
                    · {{ e.roll }} {{ 'log.vs' | ui }} {{ e.chance }} · {{ degreeKey(e.degree) | ui }}@if (e.damage > 0) { · {{ e.damage }} {{ e.resource }} }
                  </span>
                </div>
              } @else if (e | logLine; as line) {
                <span class="small">{{ line }}</span>
              }
            }
          </div>
        </aside>
      </div>
    }
  `,
})
export class CombatView {
  protected readonly barState = barState;
  protected readonly session = inject(GameSessionService);
  private readonly content = inject(ContentService);
  protected readonly targetId = signal<string | undefined>(undefined);
  protected readonly target = computed<EnemyView | undefined>(() => {
    const cv = this.session.combatView();
    const id = this.targetId();
    const picked = cv?.enemies.find((e) => e.state.id === id && !e.state.down);
    return picked ?? cv?.enemies.find((e) => !e.state.down);
  });
  protected readonly recentLog = computed(() => {
    const log = this.session.log();
    const startIndex = log.map((e) => e.kind === 'combat' && e.phase === 'start').lastIndexOf(true);
    return log.slice(Math.max(0, startIndex)).reverse();
  });

  /** The enemy's card image: universe assets are relative to the universe folder. */
  /** A condition's name in the universe, its id when the universe does not know it. */
  protected conditionName(id: string): LocalizedText {
    return this.session.universe()?.conditions.find((c) => c.id === id)?.name ?? id;
  }

  protected enemyImage(e: EnemyView): string | undefined {
    return assetUrl(this.content.universeDir(), e.enemy.image);
  }

  protected sameKind(e: EnemyView): number {
    return this.session.combatView()?.enemies.filter((x) => x.enemy.id === e.enemy.id).length ?? 1;
  }

  protected degreeKey(degree: Degree): UiKey {
    return `degree.${degree}`;
  }

  protected guardModifier(): number {
    return this.session.universe()?.settings.combat.guardModifier ?? -20;
  }

  private readonly language = inject(LanguageService);

  protected odds(p: CheckPreview): string {
    return oddsText(p, this.session.universe()?.settings.oddsDisplay.combat ?? 'exact', this.language.current());
  }
}
