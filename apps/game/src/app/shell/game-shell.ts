import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TextPipe } from '../content/text.pipe';
import { CombatView } from '../screens/combat-view';
import { NarratorService } from '../narrator/narrator.service';
import { GameSessionService } from '../session/game-session.service';
import { SettingsService } from '../settings/settings.service';

/** Header with scenario, act goals, clock and navigation; the active screen renders below. */
@Component({
  selector: 'app-game-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TextPipe, CombatView],
  template: `
    @if (session.running()) {
      <header class="topbar">
        <div class="stack">
          <span class="muted">Scenario</span>
          <strong>{{ session.scenario()?.name | t }} · {{ session.act()?.name | t }}</strong>
        </div>
        <div class="stack grow">
          <span class="muted">Act goals</span>
          <span class="row gap">
            @for (goal of session.goals(); track goal.id) {
              <span [class.done]="goal.met">{{ goal.label | t }} <span class="muted">{{ goal.progress }}/{{ goal.required }}</span></span>
            }
          </span>
        </div>
        <div class="stack clock">
          <span class="muted">{{ session.clockText() }}@if (session.clock()?.untilDeadline !== undefined) { · {{ session.clock()?.untilDeadline }} min left }</span>
          <div class="bar"><div class="fill" [style.width.%]="progress()"></div></div>
        </div>
        <nav class="row">
          <a routerLink="/play" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" class="btn">Location</a>
          <a routerLink="/play/map" routerLinkActive="active" class="btn">Map</a>
          <a routerLink="/play/party" routerLinkActive="active" class="btn">Party</a>
          <button type="button" class="btn subtle" [class.active]="narrator.enabled()" (click)="toggleNarrator()" [title]="narrator.enabled() ? 'Narrator audio on' : 'Narrator audio off'">
            Narrator {{ narrator.enabled() ? 'on' : 'off' }}
          </button>
          <a routerLink="/settings" class="btn subtle">Settings</a>
          <a routerLink="/" class="btn subtle">Menu</a>
        </nav>
      </header>
      @if (narrator.current(); as line) {
        <div class="narrator-bar"><span class="muted">Narrator</span> <em>“{{ line }}”</em> <button type="button" class="btn small subtle" (click)="narrator.stop()">stop</button></div>
      }
      @if (session.error(); as error) {
        <div class="error-bar">{{ error }} <button type="button" class="btn small" (click)="session.error.set(undefined)">dismiss</button></div>
      }
      @if (session.ending(); as ending) {
        <main class="screen centered ending">
          <span class="muted">Scenario over · {{ ending.outcome }}</span>
          <h1>{{ ending.title | t }}</h1>
          <p class="ending-text">{{ ending.text | t }}</p>
          @if (session.campaignOver()) {
            <span class="muted">Campaign over · {{ session.history().length + 1 }} scenarios</span>
            @if (session.campaign()?.epilogue; as epilogue) {
              <p class="ending-text">{{ epilogue | t }}</p>
            }
          }
          <div class="row gap">
            <a routerLink="/play/party" class="btn">Party</a>
            @if (session.nextStep(); as step) {
              <button type="button" class="btn primary" (click)="continueCampaign()" [disabled]="continuing()">
                {{ continuing() ? 'Loading…' : 'Continue the campaign' }}@if (step.restBefore) { <span class="muted"> · the party rests first</span> }
              </button>
            }
            <a routerLink="/" class="btn" [class.primary]="!session.nextStep()" (click)="session.quit()">Back to the menu</a>
          </div>
        </main>
      } @else if (session.inCombat()) {
        <main class="screen"><app-combat-view /></main>
      } @else {
        <main class="screen"><router-outlet /></main>
      }
    } @else {
      <main class="screen centered">
        <p>No scenario is running.</p>
        <a routerLink="/" class="btn">Back to the menu</a>
      </main>
    }
  `,
})
export class GameShell {
  protected readonly session = inject(GameSessionService);
  protected readonly narrator = inject(NarratorService);
  private readonly settings = inject(SettingsService);
  private readonly router = inject(Router);

  protected readonly continuing = signal(false);

  constructor() {
    if (!this.session.running()) void this.router.navigateByUrl('/');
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
