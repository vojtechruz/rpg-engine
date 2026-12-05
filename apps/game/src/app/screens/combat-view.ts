import { Component, computed, inject, signal } from '@angular/core';
import type { CheckPreview, EnemyView } from '@rpg-engine/core';
import { LanguageService } from '../content/language.service';
import { oddsText } from '../content/odds';
import { TextPipe } from '../content/text.pipe';
import { GameSessionService } from '../session/game-session.service';
import { LogLinePipe } from '../session/log-line.pipe';

/**
 * Turn-based combat: turn order, enemies to target, the acting character's
 * actions with exact odds, party status and the fight log.
 */
@Component({
  selector: 'app-combat-view',
  imports: [TextPipe, LogLinePipe],
  template: `
    @if (session.combatView(); as cv) {
      <div class="columns">
        <section class="main-col">
          <div class="panel row between">
            <div class="stack">
              <strong class="title">Combat · {{ session.location()?.name | t }}</strong>
              <span class="muted small">
                Round {{ cv.state.round }} · each round {{ cv.combat.minutesPerRound }} min
                @if (cv.combat.mandatory) { · mandatory fight }
                @for (m of session.state()?.environment ?? []; track $index) { · {{ m.label | t }} {{ m.value }} }
              </span>
            </div>
            <div class="row gap wrap">
              @for (o of cv.order; track o.id) {
                <span class="tag" [class.acting]="o.acting" [class.down-tag]="o.down" [class.enemy-tag]="!o.party">
                  {{ o.name | t }}@if (o.guarding) { · guarding }@if (o.down) { · down }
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
                [disabled]="e.state.down"
                (click)="targetId.set(e.state.id)"
              >
                <div class="portrait"></div>
                <strong>{{ e.name | t }} @if (sameKind(e) > 1) { {{ e.state.index }} }</strong>
                <span class="small">Health {{ e.state.health }} / {{ e.state.maxHealth }}@if (e.enemy.armor) { · armor {{ e.enemy.armor }} }@if (e.enemy.fleeModifier) { · flee {{ e.enemy.fleeModifier }} }</span>
                <div class="bar"><div class="fill" [style.width.%]="(e.state.health / e.state.maxHealth) * 100"></div></div>
                @if (e.state.down) { <span class="muted small">down</span> }
              </button>
            }
          </div>

          @if (cv.actor; as actor) {
            <div class="panel">
              <div class="row between">
                <strong class="title">{{ actor.name | t }} · acting now</strong>
                <span class="muted small">
                  @for (r of session.universe()?.resources ?? []; track r.id) { {{ r.name | t }} {{ actor.resources[r.id]?.current }}/{{ actor.resources[r.id]?.max }} · }
                  @for (c of actor.conditions; track c) { {{ c }} }
                </span>
              </div>
              <div class="actions">
                @if (target(); as t) {
                  @for (a of t.attacks; track $index) {
                    <button type="button" class="btn left between" (click)="session.combatAttack(t.state.id, a.weapon.item?.id)">
                      <span>Attack {{ t.name | t }} · {{ a.weapon.name | t }}</span>
                      <span class="muted small">{{ odds(a.preview) }} · {{ a.damage }} dmg</span>
                    </button>
                  }
                } @else if (cv.canAttack) {
                  <span class="muted small">Pick an enemy to attack.</span>
                } @else {
                  <span class="muted small">Nothing to attack with.</span>
                }
                <button type="button" class="btn left between" (click)="session.combatGuard()">
                  <span>Guard</span><span class="muted small">incoming attacks {{ guardModifier() }} until your next turn</span>
                </button>
                @for (i of cv.items; track i.item.id) {
                  <button type="button" class="btn left between" (click)="session.combatUseItem(i.item.id)">
                    <span>Use {{ i.item.name | t }}@if (i.quantity > 1) { ×{{ i.quantity }} }</span><span class="muted small">costs the turn</span>
                  </button>
                }
                @for (a of cv.abilities; track a.id) {
                  <button type="button" class="btn left between" [disabled]="!a.affordable" (click)="session.combatAbility(a.id)">
                    <span>{{ a.name | t }}</span><span class="muted small">ability · costs the turn</span>
                  </button>
                }
                <button type="button" class="btn left between" [disabled]="!cv.flee.allowed" (click)="session.combatFlee()">
                  <span>Flee</span>
                  <span class="muted small">
                    @if (!cv.flee.allowed) { not allowed: mandatory fight } @else if (cv.flee.preview; as p) { {{ odds(p) }} · failure costs a free hit } @else { always succeeds }
                  </span>
                </button>
              </div>
            </div>
          }
        </section>
        <aside class="side-col">
          <div class="panel">
            <strong>Party</strong>
            @for (c of session.party(); track c.id) {
              <div class="row between small" [class.muted]="c.down">
                <span>{{ c.name | t }}@if (c.down) { · down }</span>
                <span>@for (r of session.universe()?.resources ?? []; track r.id) { {{ c.resources[r.id]?.current }}/{{ c.resources[r.id]?.max }} · }</span>
              </div>
            }
          </div>
          <div class="panel grow log">
            <strong>Combat log</strong>
            @for (e of recentLog(); track $index) {
              @if (e.kind === 'attack') {
                <div [class]="'check ' + e.degree">
                  <span class="small">
                    <strong>{{ session.participantName(e.attacker) | t }}</strong> → {{ session.participantName(e.target) | t }} · {{ e.weapon | t }}
                    · {{ e.roll }} vs {{ e.chance }} · {{ e.degree }}@if (e.damage > 0) { · {{ e.damage }} {{ e.resource }} }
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
  protected readonly session = inject(GameSessionService);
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

  protected sameKind(e: EnemyView): number {
    return this.session.combatView()?.enemies.filter((x) => x.enemy.id === e.enemy.id).length ?? 1;
  }

  protected guardModifier(): number {
    return this.session.universe()?.settings.combat.guardModifier ?? -20;
  }

  private readonly language = inject(LanguageService);

  protected odds(p: CheckPreview): string {
    return oddsText(p, this.session.universe()?.settings.oddsDisplay.combat ?? 'exact', this.language.current());
  }
}
