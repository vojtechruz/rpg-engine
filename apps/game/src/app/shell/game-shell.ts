import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import type { UiKey } from '../i18n/ui-strings';
import { CombatView } from '../screens/combat-view';
import { NarratorService } from '../narrator/narrator.service';
import { GameSessionService } from '../session/game-session.service';
import { SettingsService } from '../settings/settings.service';
import { ThemeService } from '../theme/theme.service';

/** Header with scenario, act goals, clock and navigation; the active screen renders below. */
@Component({
  selector: 'app-game-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TextPipe, UiPipe, CombatView],
  template: `
    @if (session.running()) {
      <header class="topbar">
        <div class="stack">
          <span class="muted">{{ 'shell.scenario' | ui }}</span>
          <strong>{{ session.scenario()?.name | t }} · {{ session.act()?.name | t }}</strong>
        </div>
        <div class="stack grow">
          <span class="muted">{{ 'shell.actGoals' | ui }}</span>
          <span class="row gap">
            @for (goal of session.goals(); track goal.id) {
              <span [class.done]="goal.met">{{ goal.label | t }} <span class="muted">{{ goal.progress }}/{{ goal.required }}</span></span>
            }
          </span>
        </div>
        <div class="stack clock" [class.low]="clockState() === 'low'" [class.critical]="clockState() === 'critical'">
          <span class="muted">{{ session.clockText() }}@if (session.clock()?.untilDeadline !== undefined) { · {{ 'shell.minLeft' | ui: { n: session.clock()?.untilDeadline } }} }</span>
          <div class="bar deadline"><div class="fill" [style.width.%]="progress()"></div></div>
        </div>
        <nav class="row">
          <a routerLink="/play" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" class="btn">{{ 'shell.location' | ui }}</a>
          <a routerLink="/play/map" routerLinkActive="active" class="btn">{{ 'shell.map' | ui }}</a>
          <a routerLink="/play/party" routerLinkActive="active" class="btn">{{ 'shell.party' | ui }}</a>
          <button type="button" class="btn subtle" [class.active]="narrator.enabled()" (click)="toggleNarrator()">
            {{ (narrator.enabled() ? 'shell.narratorOn' : 'shell.narratorOff') | ui }}
          </button>
          <a routerLink="/glossary" class="btn subtle">{{ 'glossary.title' | ui }}</a>
          <a routerLink="/settings" class="btn subtle">{{ 'menu.settings' | ui }}</a>
          <a routerLink="/menu" class="btn subtle">{{ 'shell.menu' | ui }}</a>
        </nav>
      </header>
      @if (narrator.current(); as line) {
        <div class="narrator-bar"><span class="muted">{{ 'shell.narrator' | ui }}</span> <em>“{{ line }}”</em> <button type="button" class="btn small subtle" (click)="narrator.stop()">{{ 'shell.stop' | ui }}</button></div>
      }
      @if (session.error(); as error) {
        <div class="error-bar">{{ error }} <button type="button" class="btn small" (click)="session.error.set(undefined)">{{ 'shell.dismiss' | ui }}</button></div>
      }
      @if (session.ending(); as ending) {
        <main class="screen centered ending">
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
        <main class="screen"><app-combat-view /></main>
      } @else {
        <main class="screen"><router-outlet /></main>
      }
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
  private readonly theme = inject(ThemeService);

  protected readonly continuing = signal(false);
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
