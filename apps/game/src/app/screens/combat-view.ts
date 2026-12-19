import { Component, computed, effect, inject, signal } from '@angular/core';
import type { Degree, LocalizedText } from '@rpg-engine/content-schema';
import type { CheckPreview, EnemyView, WeaponAmmo } from '@rpg-engine/core';
import { AssetImage } from '../content/asset-image';
import { assetUrl } from '../content/assets';
import { ContentService } from '../content/content.service';
import { LanguageService } from '../content/language.service';
import { oddsText } from '../content/odds';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import { UiTextService } from '../i18n/ui-text.service';
import { WhyNot } from '../shell/why-not';
import { barState } from '../theme/bar-state';
import type { UiKey } from '../i18n/ui-strings';
import { GameSessionService } from '../session/game-session.service';
import { SettingsService } from '../settings/settings.service';
import { DigitKeys, typing } from '../shell/digit-keys';
import { LogLinePipe } from '../session/log-line.pipe';
import { TipDirective } from '../tip/tip.directive';
import type { TipTopic } from '../tip/tip';

/**
 * Turn-based combat on the skeleton of the location screen (design bible 06): the turn order and
 * the enemies on the dimmed painting of the place; beside them the acting character's numbered
 * actions with exact odds and the fight log. The party is the shell's strip. On an enemy's turn
 * the screen stops: the enemy is marked, and it acts after a moment or on Continue.
 */

/** How long the fight stands on an enemy's turn before the enemy acts. */
export const ENEMY_TURN_MS = 1400;
@Component({
  selector: 'app-combat-view',
  imports: [TextPipe, UiPipe, LogLinePipe, AssetImage, TipDirective, DigitKeys, WhyNot],
  host: { '(document:keydown)': 'onKey($event)' },
  template: `
    @if (session.combatView(); as cv) {
      <div class="play-cols" appDigitKeys>
        <section class="play-main">
          <div class="panel row between turn-row">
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
                <span class="tag" [class.acting]="o.acting" [class.down-tag]="o.down" [class.enemy-tag]="!o.party" [appTip]="initiativeTip(o)">
                  {{ o.name | t }}@if (o.guarding) { · {{ 'combat.guarding' | ui }} }@if (o.down) { · {{ 'common.down' | ui }} }
                </span>
              }
            </div>
          </div>

          <div class="combat-stage" [style.background-image]="stageImage()">
          @if (lastReload(); as r) {
            <div class="strike" role="status">
              <span class="small"><strong>{{ 'log.reloads' | ui: { who: session.participantName(r) | t } }}</strong></span>
            </div>
          } @else if (lastStrike(); as e) {
            <div [class]="'strike check ' + e.degree" role="status">
              <span class="small">
                <strong>{{ session.participantName(e.attacker) | t }}</strong> → <strong>{{ session.participantName(e.target) | t }}</strong> · {{ e.weapon | t }}
                · {{ e.roll }} {{ 'log.vs' | ui }} {{ e.chance }} · {{ degreeKey(e.degree) | ui }}@if (e.damage > 0) { · {{ e.damage }} {{ e.resource }} }@if (e.empty) { · {{ 'log.empty' | ui }} }
              </span>
            </div>
          }
          <div class="enemies">
            @for (e of cv.enemies; track e.state.id) {
              <button
                type="button"
                class="card selectable"
                [class.acting]="cv.enemyTurn?.id === e.state.id"
                [class.selected]="cv.actor && target()?.state.id === e.state.id"
                [attr.aria-pressed]="target()?.state.id === e.state.id"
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
          </div>
        </section>
        <aside class="play-side">
          @if (cv.actor; as actor) {
            <div class="panel focus">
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
                    <button type="button" class="btn opt" [disabled]="a.weapon.ammo?.ready === false" (click)="session.combatAttack(t.state.id, a.weapon.item?.id)">
                      <span>{{ 'combat.attack' | ui: { target: t.name | t, weapon: a.weapon.name | t } }}</span>
                      <span class="muted small">
                        @if (a.weapon.ammo; as am) {
                          @if (!am.ready) { {{ (am.capacity !== undefined ? 'combat.empty' : 'combat.noRounds') | ui }} } @else { {{ odds(a.preview) }} · {{ 'combat.dmg' | ui: { n: a.damage } }} · {{ rounds(am) }} }
                        } @else {
                          {{ odds(a.preview) }} · {{ 'combat.dmg' | ui: { n: a.damage } }}
                        }
                      </span>
                    </button>
                  }
                } @else if (cv.canAttack) {
                  <span class="muted small">{{ 'combat.pickEnemy' | ui }}</span>
                } @else {
                  <span class="muted small">{{ 'combat.nothingToAttack' | ui }}</span>
                }
                @for (r of cv.reloads; track r.item.id) {
                  <button type="button" class="btn opt" (click)="session.combatReload(r.item.id)">
                    <span>{{ 'combat.reload' | ui: { weapon: r.item.name | t } }} · {{ rounds(r.ammo) }}</span>
                    <span class="muted small">{{ 'combat.reloadHint' | ui: { n: r.ammo.spare } }}</span>
                  </button>
                }
                <button type="button" class="btn opt" (click)="session.combatGuard()">
                  <span>{{ 'combat.guard' | ui }}</span><span class="muted small">{{ 'combat.guardHint' | ui: { n: guardModifier() } }}</span>
                </button>
                @for (i of cv.items; track i.item.id) {
                  <button type="button" class="btn opt" (click)="session.combatUseItem(i.item.id)">
                    <span>{{ 'combat.use' | ui: { item: i.item.name | t } }}@if (i.quantity > 1) { ×{{ i.quantity }} }</span><span class="muted small">{{ 'combat.costsTurn' | ui }}</span>
                  </button>
                }
                @for (a of cv.abilities; track a.id) {
                  <button type="button" class="btn opt" [disabled]="!a.affordable" (click)="session.combatAbility(a.id)">
                    <span class="opt-text"><span>{{ a.name | t }}</span>@if (a.missing; as miss) { <app-why-not [shortfall]="{ kind: 'resource', id: miss.resource, need: miss.need, have: miss.have }" /> }</span>
                    <span class="muted small">{{ 'combat.abilityCostsTurn' | ui }}</span>
                  </button>
                }
                <button type="button" class="btn opt" [disabled]="!cv.flee.allowed" (click)="session.combatFlee()">
                  <span>{{ 'combat.flee' | ui }}</span>
                  <span class="muted small">
                    @if (!cv.flee.allowed) { {{ 'combat.notAllowed' | ui }} } @else if (cv.flee.preview; as p) { {{ odds(p) }} · {{ 'combat.fleeFail' | ui }} } @else { {{ 'combat.alwaysSucceeds' | ui }} }
                  </span>
                </button>
              </div>
            </div>
          }
          @if (cv.enemyTurn; as foe) {
            <div class="panel focus">
              <strong class="title">{{ 'combat.enemyTurn' | ui: { name: session.participantName(foe.id) | t } }}</strong>
              <div class="actions">
                <button type="button" class="btn opt" (click)="session.combatEnemyTurn()">
                  <span>{{ 'combat.continue' | ui }}</span>
                  <span class="muted small">{{ (pauses() ? 'combat.continueHint' : 'combat.enemyTurnHint') | ui }}</span>
                </button>
              </div>
            </div>
          }
          <div class="panel log play-log">
            <strong>{{ 'combat.log' | ui }}</strong>
            @for (e of recentLog(); track $index) {
              @if (e.kind === 'attack') {
                <div [class]="'check ' + e.degree">
                  <span class="small">
                    <strong>{{ session.participantName(e.attacker) | t }}</strong> → {{ session.participantName(e.target) | t }} · {{ e.weapon | t }}
                    · {{ e.roll }} {{ 'log.vs' | ui }} {{ e.chance }} · {{ degreeKey(e.degree) | ui }}@if (e.damage > 0) { · {{ e.damage }} {{ e.resource }} }@if (e.empty) { · {{ 'log.empty' | ui }} }@if (e.rounds !== undefined) { · {{ 'log.roundsLeft' | ui: { n: e.rounds } }} }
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
  private readonly ui = inject(UiTextService);
  private readonly settings = inject(SettingsService);
  protected readonly targetId = signal<string | undefined>(undefined);
  protected readonly pauses = computed(() => this.settings.settings().enemyTurnPause !== false);
  /** The attack the last enemy turn made, kept on the stage until the next action replaces it. */
  protected readonly lastStrike = computed(() => {
    const enemies = new Set((this.session.combatView()?.enemies ?? []).map((e) => e.state.id));
    for (const e of [...this.session.lastEvents()].reverse()) if (e.kind === 'attack' && enemies.has(e.attacker)) return e;
    return undefined;
  });
  /** The enemy that spent the last enemy turn reloading; shown in place of a strike. */
  protected readonly lastReload = computed(() => {
    const enemies = new Set((this.session.combatView()?.enemies ?? []).map((e) => e.state.id));
    for (const e of [...this.session.lastEvents()].reverse()) {
      if (e.kind === 'attack') return undefined;
      if (e.kind === 'combat' && e.phase === 'reload' && e.who !== undefined && enemies.has(e.who)) return e.who;
    }
    return undefined;
  });

  constructor() {
    // The fight waits on an enemy: it acts after the pause (at once with the pause off). Every
    // enemy turn is a new state, so this runs again for the next enemy in the order.
    effect((onCleanup) => {
      if (!this.session.combatView()?.enemyTurn) return;
      const timer = setTimeout(() => this.session.combatEnemyTurn(), this.pauses() ? ENEMY_TURN_MS : 0);
      onCleanup(() => clearTimeout(timer));
    });
  }

  /** Who rolled what for the order, as the tooltip of an order tag. */
  protected initiativeTip(o: { name: LocalizedText; initiative?: { roll: number; bonus: number } | undefined }): TipTopic | undefined {
    const i = o.initiative;
    return i ? { kind: 'text', title: o.name, body: this.ui.t('combat.initiative', { total: i.roll + i.bonus, roll: i.roll, bonus: i.bonus }) } : undefined;
  }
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

  /** The painting of the place the fight is in, behind the enemies. */
  protected readonly stageImage = computed(() => {
    const url = this.session.locationThumb();
    return url ? `url("${url}")` : null;
  });

  /** Left and right move the target between the enemies still standing. */
  protected onKey(event: KeyboardEvent): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || typing(event.target)) return;
    const standing = (this.session.combatView()?.enemies ?? []).filter((e) => !e.state.down);
    if (standing.length < 2) return;
    const at = standing.findIndex((e) => e.state.id === this.target()?.state.id);
    const next = standing[(at + (event.key === 'ArrowRight' ? 1 : -1) + standing.length) % standing.length];
    if (!next) return;
    event.preventDefault();
    this.targetId.set(next.state.id);
  }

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

  /** Rounds of a weapon: loaded out of what it holds, or what is left in the quiver. */
  protected rounds(a: WeaponAmmo): string {
    return a.capacity !== undefined ? this.ui.t('combat.loaded', { n: a.loaded ?? 0, cap: a.capacity }) : this.ui.t('combat.roundsLeft', { n: a.spare });
  }

  protected odds(p: CheckPreview): string {
    return oddsText(p, this.session.universe()?.settings.oddsDisplay.combat ?? 'exact', this.language.current());
  }
}
