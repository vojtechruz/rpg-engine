import { Component, computed, effect, inject, signal } from '@angular/core';
import type { Degree, LocalizedText } from '@rpg-engine/content-schema';
import { UNARMED, type AttackPreview, type CheckPreview, type EnemyView, type WeaponAmmo } from '@rpg-engine/core';
import { AssetImage } from '../content/asset-image';
import { assetUrl, served } from '../content/assets';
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
import { SfxService } from '../sfx/sfx.service';
import { DigitKeys, typing } from '../shell/digit-keys';
import { LogLinePipe } from '../session/log-line.pipe';
import { TipDirective } from '../tip/tip.directive';
import type { TipTopic } from '../tip/tip';

/**
 * Turn-based combat as a scene on the skeleton of the location screen (design bible 06): the
 * order of turns as a row of faces, and the enemies standing on the painting of the place as
 * their cut-out figures, each over a plate with its name, health and what changes its numbers;
 * beside them the acting character's numbered actions with exact odds and the fight log. The
 * party is the shell's strip. On an enemy's turn the screen stops: the enemy is marked, and it
 * acts after a moment or on Continue. Motion is procedural only: figures breathe, one that was
 * hit shakes, one that struck leans in.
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
              </span>
              <div class="chips">
                @for (m of session.state()?.environment ?? []; track $index) { <span class="tag chip">{{ m.label | t }} {{ signed(m.value) }}</span> }
              </div>
            </div>
            <ol class="order-row" [attr.aria-label]="'combat.order' | ui">
              @for (o of cv.order; track o.id) {
                <li class="order-token" [class]="motion().of[o.id] ?? ''" [class.acting]="o.acting" [class.down]="o.down" [class.foe]="!o.party" [class.guarding]="o.guarding" [class.faced]="orderFace(o)" [style.--face-w]="orderFace(o)?.w" [style.--face-x]="orderFace(o)?.x" [style.--face-y]="orderFace(o)?.y" [appTip]="orderTip(o)" [attr.aria-label]="o.name | t" tabindex="0">
                  <app-asset-image class="portrait" [src]="orderImage(o)" alt="" />
                  @if (orderIndex(o.id); as n) { <span class="order-n">{{ n }}</span> }
                </li>
              }
            </ol>
          </div>

          <div class="combat-stage combat-scene" [style.background-image]="stageImage()">
          @if (lastReload(); as r) {
            <div class="strike" role="status">
              <span class="small"><strong>{{ 'log.reloads' | ui: { who: session.participantName(r) | t } }}</strong></span>
            </div>
          } @else if (lastStrike(); as e) {
            <div [class]="'strike check ' + e.degree" role="status">
              <span class="small">
                <strong>{{ session.participantName(e.attacker) | t }}</strong> → <strong>{{ session.participantName(e.target) | t }}</strong> · {{ e.weapon | t }}
                · {{ e.roll }} {{ 'log.vs' | ui }} {{ e.chance }} · {{ degreeKey(e.degree) | ui }}@if (e.damage > 0) { · {{ e.damage }} {{ e.flat ? ('combat.flatHarm' | ui) : e.resource }} }@if (e.empty) { · {{ 'log.empty' | ui }} }
              </span>
            </div>
          }
          <div class="figures" [style.--count]="cv.enemies.length" [style.--fig]="figureHeight(cv.enemies.length)">
            @for (e of cv.enemies; track e.state.id; let i = $index) {
              <button
                type="button"
                [class]="'figure ' + (motion().of[e.state.id] ?? '')"
                [class.acting]="cv.enemyTurn?.id === e.state.id"
                [class.selected]="cv.actor && target()?.state.id === e.state.id"
                [class.down]="e.state.down"
                [class.out]="e.state.out"
                [class.lying]="e.state.down && e.enemy.remains?.image"
                [style.--phase]="i"
                [attr.aria-pressed]="target()?.state.id === e.state.id"
                [appTip]="{ kind: 'enemy', id: e.enemy.id }"
                [disabled]="e.state.down"
                (click)="targetId.set(e.state.id)"
              >
                <span class="figure-art"><app-asset-image [src]="figureImage(e)" [alt]="e.name | t" /></span>
                <span class="plate">
                  <strong class="plate-name">{{ e.name | t }}@if (sameKind(e) > 1) { {{ ' ' + e.state.index }} }</strong>
                  @if (e.state.down) {
                    <span class="muted small">{{ (e.state.out ? 'combat.out' : 'common.down') | ui }}</span>
                  } @else {
                    <span class="plate-health">
                      <span [class]="'bar ' + barState(e.state.health, e.state.maxHealth)"><span class="fill" [style.width.%]="(e.state.health / e.state.maxHealth) * 100"></span></span>
                      <span class="small num">{{ e.state.health }}/{{ e.state.maxHealth }}</span>
                    </span>
                    <span class="chips">
                      @if (cv.enemyTurn?.id === e.state.id) { <span class="tag chip acting">{{ 'combat.acting' | ui }}</span> }
                      @if (cv.actor && target()?.state.id === e.state.id) { <span class="tag chip aim">{{ 'combat.target' | ui }}</span> }
                      @if (e.stun && e.stun.shadow > 0) { <span class="tag chip" [appTip]="{ kind: 'text', title: ('combat.flat' | ui), body: ('combat.stunTip' | ui: { n: e.stun.shadow, need: e.stun.need }) }">{{ 'combat.stun' | ui: { n: e.stun.shadow, need: e.stun.need } }}</span> }
                      @if (e.enemy.armor) { <span class="tag chip">{{ 'combat.armor' | ui: { n: e.enemy.armor } }}</span> }
                      @if (e.enemy.fleeModifier) { <span class="tag chip">{{ 'combat.fleeMod' | ui: { n: signed(e.enemy.fleeModifier) } }}</span> }
                    </span>
                  }
                </span>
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
                    <button type="button" class="btn opt" [disabled]="a.weapon.ammo?.ready === false || flatBar(t, a) !== undefined" (click)="session.combatAttack(t.state.id, a.weapon.item?.id ?? unarmed, flat())">
                      <span>{{ (flat() ? 'combat.attackFlat' : 'combat.attack') | ui: { target: t.name | t, weapon: a.weapon.name | t } }}</span>
                      <span class="muted small">
                        @if (flatBar(t, a); as why) {
                          {{ why | ui }}
                        } @else if (flat()) {
                          {{ odds(a.preview) }} · {{ 'combat.dmgFlat' | ui: { n: a.damage } }}
                        } @else if (a.weapon.ammo; as am) {
                          @if (!am.ready) { {{ (am.capacity !== undefined ? 'combat.empty' : 'combat.noRounds') | ui }} } @else { {{ odds(a.preview) }} · {{ 'combat.dmg' | ui: { n: a.damage } }} · {{ rounds(am) }} }
                        } @else {
                          {{ odds(a.preview) }} · {{ 'combat.dmg' | ui: { n: a.damage } }}
                        }
                      </span>
                    </button>
                  }
                  <button type="button" class="btn opt flat-switch" [class.on]="flat()" [attr.aria-pressed]="flat()" (click)="flat.set(!flat())">
                    <span>{{ 'combat.flat' | ui }}</span>
                    <span class="muted small">{{ (flat() ? 'combat.flatOn' : 'combat.flatOff') | ui }} · <kbd>N</kbd></span>
                  </button>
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
                    · {{ e.roll }} {{ 'log.vs' | ui }} {{ e.chance }} · {{ degreeKey(e.degree) | ui }}@if (e.damage > 0) { · {{ e.damage }} {{ e.flat ? ('combat.flatHarm' | ui) : e.resource }} }@if (e.empty) { · {{ 'log.empty' | ui }} }@if (e.rounds !== undefined) { · {{ 'log.roundsLeft' | ui: { n: e.rounds } }} }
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
  private readonly sfx = inject(SfxService);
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

  /** Who it is, what it rolled for the order and what it is doing, as the tooltip of an order token. */
  protected orderTip(o: { name: LocalizedText; down: boolean; guarding: boolean; initiative?: { roll: number; bonus: number } | undefined }): TipTopic {
    const i = o.initiative;
    const lines = [
      ...(i ? [this.ui.t('combat.initiative', { total: i.roll + i.bonus, roll: i.roll, bonus: i.bonus })] : []),
      ...(o.guarding ? [this.ui.t('combat.guarding')] : []),
      ...(o.down ? [this.ui.t('common.down')] : []),
    ];
    return { kind: 'text', title: o.name, body: lines.join(' · ') };
  }

  /** The face of an order token: a member's portrait, an enemy's figure. */
  protected orderImage(o: { id: string; party: boolean }): string | undefined {
    const state = this.session.state();
    if (o.party) {
      const c = state?.party.find((m) => m.id === o.id);
      const portrait = c?.portrait ?? (c?.archetype !== undefined ? this.session.ctx()?.archetypes.get(c.archetype)?.portrait : undefined);
      return assetUrl(this.content.universeDir(), portrait);
    }
    const e = this.session.combatView()?.enemies.find((x) => x.state.id === o.id);
    return e ? this.enemyImage(e) : undefined;
  }

  /**
   * The cut of an enemy's figure its token shows, when the kind names its `face`: the image's
   * width and offset in the token, in percent of the token.
   */
  protected orderFace(o: { id: string; party: boolean }): { w: string; x: string; y: string } | undefined {
    if (o.party) return undefined;
    const face = this.session.combatView()?.enemies.find((x) => x.state.id === o.id)?.enemy.face;
    if (!face) return undefined;
    const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;
    return { w: pct(1 / face.size), x: pct(-(face.x - face.size / 2) / face.size), y: pct(-(face.y - face.size / 2) / face.size) };
  }

  /** The number that tells enemies of one kind apart, on the token as on the plate. */
  protected orderIndex(id: string): number | undefined {
    const e = this.session.combatView()?.enemies.find((x) => x.state.id === id);
    return e && this.sameKind(e) > 1 ? e.state.index : undefined;
  }

  /** How tall a standing figure is, in hundredths of the stage: one enemy is the motif, a crowd is small. */
  protected figureHeight(count: number): number {
    return [66, 66, 60, 52, 46][Math.min(count, 4)] ?? 40;
  }

  /** Standing, its figure; down, what it leaves lying, when the kind has that picture. */
  protected figureImage(e: EnemyView): string | undefined {
    return assetUrl(this.content.universeDir(), e.state.down ? (e.enemy.remains?.image ?? e.enemy.image) : e.enemy.image);
  }

  protected signed(n: number): string {
    return n > 0 ? `+${n}` : `${n}`;
  }

  /**
   * What the last action did to the figures and the tokens: one that was hit shakes, one that was
   * missed sways aside, one that struck leans in (the sounds of the same action play beside it).
   */
  protected readonly motion = this.sfx.motion;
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
    const plain = this.session.fightBackdrop();
    const url = plain === undefined ? undefined : served(plain);
    return url ? `url("${url}")` : null;
  });

  /** Whether the acting character strikes with the flat: harm that knocks out and does not wound. */
  protected readonly flat = signal(false);
  protected readonly unarmed = UNARMED;

  /** Why this attack cannot be struck with the flat on this enemy; undefined when it can, or when the flat is off. */
  protected flatBar(t: EnemyView, a: AttackPreview): UiKey | undefined {
    if (!this.flat()) return undefined;
    if (a.weapon.ranged) return 'combat.flatRanged';
    return t.stun === undefined ? 'combat.flatNo' : undefined;
  }

  /** Left and right move the target between the enemies still standing; N switches the flat. */
  protected onKey(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || typing(event.target)) return;
    if (event.key === 'n' || event.key === 'N') {
      if (!this.session.combatView()?.actor) return;
      event.preventDefault();
      this.flat.set(!this.flat());
      return;
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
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
