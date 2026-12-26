import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { BAR_ICONS, type BarIcon } from '@rpg-engine/content-schema';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import type { UiKey } from '../i18n/ui-strings';
import { AftermathView } from '../screens/aftermath-view';
import { CombatView } from '../screens/combat-view';
import { ContentService } from '../content/content.service';
import { served } from '../content/assets';
import { sceneUrl } from '../content/scenes';
import { NarratorService } from '../narrator/narrator.service';
import { GameSessionService } from '../session/game-session.service';
import { SettingsService } from '../settings/settings.service';
import { ThemeService } from '../theme/theme.service';
import { TipDirective } from '../tip/tip.directive';
import { typing } from './digit-keys';
import { PartyStrip } from './party-strip';

/**
 * The skeleton of play (design bible 06): a title bar with the place, the act goals, the clock
 * and the corner icons; the stage, the only part that scrolls; the party strip. The page itself
 * never scrolls. Keys: M the map, D the character sheets (both toggle back to the location),
 * C the casebook, G the glossary, N the narrator, Escape one step back and from the location to the menu.
 */
/** Degrees of the hour and the minute hand after `minutes` of game time counted from a midnight. */
export function handAngles(minutes: number): { hour: number; minute: number } {
  return { hour: minutes * 0.5, minute: minutes * 6 };
}

/** Radius of the ring on the dial that shows the time left, in the dial's own units. */
export const LEFT_RING_RADIUS = 18;

/**
 * The time left as a stretch of the dial's rim: it starts at the hour hand and runs to where the
 * hand will stand at the deadline. A dial holds twelve hours, so anything longer fills the ring.
 */
export function deadlineArc(nowMinutes: number, left: number): { start: number; dash: string } {
  const round = 2 * Math.PI * LEFT_RING_RADIUS;
  const sweep = Math.min(Math.max(left, 0), 720) * 0.5;
  return { start: (nowMinutes * 0.5) % 360, dash: `${((round * sweep) / 360).toFixed(2)} ${round.toFixed(2)}` };
}

/** The dash pattern that fills `percent` of a ring of radius 15, starting at the top. */
export function ringDash(percent: number): string {
  const round = 2 * Math.PI * 15;
  const part = Math.min(Math.max(percent, 0), 100) / 100;
  return `${(round * part).toFixed(2)} ${round.toFixed(2)}`;
}

/** Game minutes in words a watch owner would use: "6 h 40 min", "2 h", "35 min". */
export function durationText(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${m} min`;
}

@Component({
  selector: 'app-game-shell',
  imports: [RouterOutlet, RouterLink, TextPipe, UiPipe, CombatView, AftermathView, PartyStrip, TipDirective],
  host: {
    '[class.play]': 'session.running()',
    '[class.on-table]': 'session.running() && table() !== undefined',
    '[style.--table-image]': 'table()',
    '(document:keydown)': 'onKey($event)',
  },
  template: `
    @if (session.running()) {
      <header class="topbar">
        <div class="stack topbar-place">
          <strong>{{ session.location()?.name | t }}</strong>
          <span class="muted small">{{ session.scenario()?.name | t }} · {{ session.act()?.name | t }}</span>
        </div>
        <div class="stack grow">
          <span class="muted small">{{ 'shell.actGoals' | ui }}</span>
          <span class="row gap wrap">
            @for (goal of session.goals(); track goal.id) {
              <span [class.done]="goal.met">{{ goal.label | t }}@if (goal.required > 1) { <span class="muted">{{ goal.progress }}/{{ goal.required }}</span>}</span>
            }
          </span>
        </div>
        <div class="row clock" [class.low]="clockState() === 'low'" [class.critical]="clockState() === 'critical'">
          @if (theme.clockDial()) {
            <svg class="clock-dial" [class.painted]="watch()" viewBox="0 0 40 40" aria-hidden="true">
              @if (watch(); as face) {
                <image [attr.href]="face" x="0" y="0" width="40" height="40" />
              } @else {
                <circle class="dial-rim" cx="20" cy="20" r="18" />
              }
              <g [attr.transform]="watch() ? 'translate(20 20) scale(0.8) translate(-20 -20)' : null">
                @for (h of dialHours; track h) {
                  <line class="dial-tick" x1="20" y1="3.5" x2="20" [attr.y2]="h % 3 === 0 ? 7.5 : 5.5" [attr.transform]="'rotate(' + h * 30 + ' 20 20)'" />
                }
                @if (leftArc(); as arc) {
                  <circle class="dial-left" cx="20" cy="20" r="18" [attr.stroke-dasharray]="arc.dash" [attr.transform]="'rotate(' + (arc.start - 90) + ' 20 20)'" />
                }
                <line class="dial-hand hour" x1="20" y1="21.5" x2="20" y2="11" [style.transform]="'rotate(' + hands().hour + 'deg)'" />
                <line class="dial-hand minute" x1="20" y1="22.5" x2="20" y2="6" [style.transform]="'rotate(' + hands().minute + 'deg)'" />
                <circle class="dial-pin" cx="20" cy="20" r="1.3" />
              </g>
            </svg>
            <div class="stack clock-text words">
              <span>{{ session.clockText() }}</span>
              @if (session.clock()?.untilDeadline; as left) { <span class="muted">{{ 'shell.left' | ui: { t: duration(left) } }}</span> }
              @else if (session.clock()?.untilDeadline === 0) { <span class="muted">{{ 'shell.left' | ui: { t: duration(0) } }}</span> }
            </div>
          } @else if (theme.clockRing()) {
            <svg class="clock-ring" viewBox="0 0 40 40" aria-hidden="true">
              <circle class="ring-track" cx="20" cy="20" r="15" />
              <circle class="ring-fill" cx="20" cy="20" r="15" [attr.stroke-dasharray]="ringDash(progress())" transform="rotate(-90 20 20)" />
            </svg>
            <span class="muted clock-text">{{ session.clockText() }}@if (session.clock()?.untilDeadline !== undefined) { · {{ 'shell.minLeft' | ui: { n: session.clock()?.untilDeadline } }} }</span>
          } @else {
            <div class="stack clock-text">
              <span class="muted">{{ session.clockText() }}@if (session.clock()?.untilDeadline !== undefined) { · {{ 'shell.minLeft' | ui: { n: session.clock()?.untilDeadline } }} }</span>
              <div class="bar deadline"><div class="fill" [style.width.%]="progress()"></div></div>
            </div>
          }
        </div>
        <nav class="row corner-nav" [attr.aria-label]="'shell.menu' | ui">
          <button type="button" class="icon-btn" [class.active]="view() === 'map'" [disabled]="locked()" [attr.aria-label]="'shell.map' | ui" [attr.aria-pressed]="view() === 'map'" aria-keyshortcuts="M"
            [appTip]="{ kind: 'text', title: ('shell.map' | ui) + ' · M' }" [appTipNamesOnly]="true" (click)="toggle('map')">
            @if (icons().map; as drawn) { <span class="bar-icon" [style.--icon]="drawn"></span> } @else {
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14" /></svg>
            }
          </button>
          <button type="button" class="icon-btn" [class.active]="view() === 'party'" [disabled]="locked()" [attr.aria-label]="'shell.sheet' | ui" [attr.aria-pressed]="view() === 'party'" aria-keyshortcuts="D"
            [appTip]="{ kind: 'text', title: ('shell.sheet' | ui) + ' · D' }" [appTipNamesOnly]="true" (click)="toggle('party')">
            @if (icons().party; as drawn) { <span class="bar-icon" [style.--icon]="drawn"></span> } @else {
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5.2a3.2 3.2 0 0 1 0 5.6M17.5 14.3c2.100.9 3.500 3 3.500 5.7" /></svg>
            }
          </button>
          <button type="button" class="icon-btn" [class.active]="view() === 'case'" [disabled]="locked()" [attr.aria-label]="'case.title' | ui" [attr.aria-pressed]="view() === 'case'" aria-keyshortcuts="C"
            [appTip]="{ kind: 'text', title: ('case.title' | ui) + ' · C' }" [appTipNamesOnly]="true" (click)="toggle('case')">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h6l2 2h8v10H4zM8 13h8M8 16h5" /></svg>
          </button>
          <a routerLink="/glossary" class="icon-btn" [attr.aria-label]="'glossary.title' | ui" aria-keyshortcuts="G"
            [appTip]="{ kind: 'text', title: ('glossary.title' | ui) + ' · G' }" [appTipNamesOnly]="true">
            @if (icons().glossary; as drawn) { <span class="bar-icon" [style.--icon]="drawn"></span> } @else {
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM9 9h6M9 13h6" /></svg>
            }
          </a>
          <button type="button" class="icon-btn" [class.active]="narrator.enabled()" [attr.aria-label]="(narrator.enabled() ? 'shell.narratorOn' : 'shell.narratorOff') | ui" [attr.aria-pressed]="narrator.enabled()" aria-keyshortcuts="N"
            [appTip]="{ kind: 'text', title: ((narrator.enabled() ? 'shell.narratorOn' : 'shell.narratorOff') | ui) + ' · N' }" [appTipNamesOnly]="true" (click)="toggleNarrator()">
            @if (icons().narrator; as drawn) { <span class="bar-icon" [class.off]="!narrator.enabled()" [style.--icon]="drawn"></span>@if (!narrator.enabled()) { <span class="bar-icon-strike"></span> } } @else {
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6L8 10z" />@if (narrator.enabled()) { <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" /> } @else { <path d="M16.5 9.5l5 5M21.5 9.5l-5 5" /> }</svg>
            }
          </button>
          <a routerLink="/settings" class="icon-btn" [attr.aria-label]="'menu.settings' | ui"
            [appTip]="{ kind: 'text', title: ('menu.settings' | ui) }" [appTipNamesOnly]="true">
            @if (icons().settings; as drawn) { <span class="bar-icon" [style.--icon]="drawn"></span> } @else {
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.100 2.100M16.6 16.6l2.100 2.100M5.3 18.7l2.100-2.100M16.6 7.400l2.100-2.100" /></svg>
            }
          </a>
          <a routerLink="/menu" class="icon-btn" [attr.aria-label]="'shell.menu' | ui" aria-keyshortcuts="Escape"
            [appTip]="{ kind: 'text', title: ('shell.menu' | ui) + ' · Esc' }" [appTipNamesOnly]="true">
            @if (icons().menu; as drawn) { <span class="bar-icon" [style.--icon]="drawn"></span> } @else {
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
            }
          </a>
        </nav>
      </header>
      <div class="play-bars">
      @if (narrator.current(); as line) {
        <div class="narrator-bar"><span class="muted">{{ 'shell.narrator' | ui }}</span> <em>“{{ line }}”</em> <button type="button" class="btn small subtle" (click)="narrator.stop()">{{ 'shell.stop' | ui }}</button></div>
      }
      @if (session.error(); as error) {
        <div class="error-bar">{{ error }} <button type="button" class="btn small" (click)="session.error.set(undefined)">{{ 'shell.dismiss' | ui }}</button></div>
      }
      </div>
      @if (session.ending(); as ending) {
        <main class="screen play-stage centered ending">
          <span class="muted">{{ 'ending.over' | ui: { outcome: outcomeKey(ending.outcome) | ui } }}</span>
          <h1>{{ ending.title | t }}</h1>
          <p class="ending-text">{{ ending.text | t }}</p>
          @if (session.campaignOver()) {
            <span class="muted">{{ 'ending.campaignOver' | ui: { n: session.history().length + 1 } }}</span>
            @if (session.campaign()?.epilogue; as epilogue) {
              <p class="ending-text">{{ epilogue | t }}</p>
            }
          }
          <div class="row gap">
            <a routerLink="/play/party" class="btn">{{ 'shell.party' | ui }}</a>
            @if (session.nextStep(); as step) {
              <button type="button" class="btn primary" (click)="continueCampaign()" [disabled]="continuing()">
                {{ (continuing() ? 'common.loading' : 'ending.continue') | ui }}@if (step.restBefore) { <span class="muted"> {{ 'ending.restFirst' | ui }}</span> }
              </button>
            }
            <a routerLink="/menu" class="btn" [class.primary]="!session.nextStep()" (click)="session.quit()">{{ 'menu.backToMenu' | ui }}</a>
          </div>
        </main>
      } @else if (session.inCombat()) {
        <main class="screen play-stage"><app-combat-view /></main>
      } @else if (session.aftermath()) {
        <main class="screen play-stage"><app-aftermath-view /></main>
      } @else {
        <main class="screen play-stage"><router-outlet /></main>
      }
      <app-party-strip />
    } @else {
      <main class="screen centered">
        <p>{{ 'shell.noScenario' | ui }}</p>
        <a routerLink="/menu" class="btn">{{ 'menu.backToMenu' | ui }}</a>
      </main>
    }
  `,
})
export class GameShell {
  protected readonly session = inject(GameSessionService);
  protected readonly narrator = inject(NarratorService);
  private readonly settings = inject(SettingsService);
  private readonly router = inject(Router);
  protected readonly theme = inject(ThemeService);
  private readonly content = inject(ContentService);

  /** The table the game lies on (05): the universe's `scenes.table` as a CSS image, or nothing. */
  protected readonly table = computed(() => {
    const world = this.content.universeChoice();
    const scene = world?.scenes?.table;
    return world && scene ? `url("${sceneUrl(world.dir, scene)}")` : undefined;
  });

  /** The painted face of the watch (05): the universe's `scenes.watch`, or nothing and the dial is a drawn rim. */
  protected readonly watch = computed(() => {
    const world = this.content.universeChoice();
    const scene = world?.scenes?.watch;
    return world && scene ? sceneUrl(world.dir, scene) : undefined;
  });

  /** The universe's own drawings for the bar buttons (05 "Bar icons"), as CSS images; a missing one keeps the line icon. */
  protected readonly icons = computed(() => {
    const world = this.content.universeChoice();
    const out: Partial<Record<BarIcon, string>> = {};
    for (const key of BAR_ICONS) {
      const path = world?.barIcons?.[key];
      if (world && path) out[key] = `url("${served(`content/${world.dir}/${path}`)}")`;
    }
    return out;
  });

  protected readonly continuing = signal(false);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );
  /** What the stage shows outside a fight. */
  protected readonly view = computed<'location' | 'map' | 'party' | 'case'>(() =>
    this.url().startsWith('/play/map') ? 'map' : this.url().startsWith('/play/party') ? 'party' : this.url().startsWith('/play/case') ? 'case' : 'location',
  );
  /** A fight or an ending holds the stage: the map and the sheets wait. */
  protected readonly locked = computed(() => this.session.inCombat() || this.session.aftermath() !== undefined || this.session.ending() !== undefined);
  protected readonly dialHours = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  /** The hands of the dial: angles that only grow with game time, so a hand never runs back. */
  protected readonly hands = computed(() => {
    const c = this.session.clock();
    return handAngles(c ? c.day * 1440 + c.hour * 60 + c.minute : 0);
  });
  /** The time left as a stretch of the dial's ring, when the act has a deadline. */
  protected readonly leftArc = computed(() => {
    const c = this.session.clock();
    return c?.untilDeadline === undefined ? undefined : deadlineArc(c.hour * 60 + c.minute, c.untilDeadline);
  });
  protected ringDash(percent: number): string {
    return ringDash(percent);
  }
  protected duration(minutes: number): string {
    return durationText(minutes);
  }
  /** The clock turns low or critical by the theme's thresholds in game minutes before the deadline (05 `controls.clock`). */
  protected readonly clockState = computed(() => {
    const left = this.session.clock()?.untilDeadline;
    const { low, critical } = this.theme.clockThresholds();
    if (left === undefined) return 'normal';
    return left < critical ? 'critical' : left < low ? 'low' : 'normal';
  });

  constructor() {
    if (!this.session.running()) void this.router.navigateByUrl('/menu');
  }

  /** Carries the party into the next scenario of the campaign and shows its first location. */
  protected async continueCampaign(): Promise<void> {
    if (this.continuing()) return;
    this.continuing.set(true);
    try {
      if (await this.session.continueCampaign()) await this.router.navigateByUrl('/play');
    } finally {
      this.continuing.set(false);
    }
  }

  protected outcomeKey(outcome: 'success' | 'partial' | 'failure'): UiKey {
    return `outcome.${outcome}`;
  }

  /** The map and the sheets toggle: the same icon or key leads back to the location. */
  protected toggle(view: 'map' | 'party' | 'case'): void {
    if (this.locked()) return;
    void this.router.navigateByUrl(this.view() === view ? '/play' : `/play/${view}`);
  }

  protected onKey(event: KeyboardEvent): void {
    if (!this.session.running() || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || typing(event.target)) return;
    switch (event.key.toLowerCase()) {
      case 'm':
        this.toggle('map');
        break;
      case 'd':
        this.toggle('party');
        break;
      case 'c':
        this.toggle('case');
        break;
      case 'g':
        void this.router.navigateByUrl('/glossary');
        break;
      case 'n':
        this.toggleNarrator();
        break;
      case 'escape':
        // After every other listener: a tooltip or a selected clue takes the key first.
        setTimeout(() => {
          if (!event.defaultPrevented) void this.router.navigateByUrl(this.view() === 'location' || this.locked() ? '/menu' : '/play');
        });
        break;
    }
  }

  protected toggleNarrator(): void {
    this.settings.updateNarrator({ audio: !this.narrator.enabled() });
  }

  protected progress(): number {
    const deadline = this.session.act()?.deadlineMinute;
    const minutes = this.session.state()?.minutes ?? 0;
    if (!deadline) return 0;
    return Math.min(100, (minutes / deadline) * 100);
  }
}
