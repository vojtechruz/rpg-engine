import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TextPipe } from '../content/text.pipe';
import { GameSessionService } from '../session/game-session.service';

/** Header with scenario, act goal, clock and navigation; the active screen renders below. */
@Component({
  selector: 'app-game-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TextPipe],
  template: `
    @if (session.scenario(); as scenario) {
      <header class="topbar">
        <div class="stack">
          <span class="muted">Scenario</span>
          <strong>{{ scenario.name | t }} · {{ session.act()?.name | t }}</strong>
        </div>
        <div class="stack grow">
          <span class="muted">Act goal</span>
          <span>
            @for (goal of session.act()?.goals ?? []; track goal.id) {
              <span>{{ goal.label | t }}</span>
            }
          </span>
        </div>
        <div class="stack clock">
          <span class="muted">Time · {{ session.clock() }}@if (session.minutesLeft() !== undefined) { · {{ session.minutesLeft() }} min left }</span>
          <div class="bar"><div class="fill" [style.width.%]="progress()"></div></div>
        </div>
        <nav class="row">
          <a routerLink="/play" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" class="btn">Location</a>
          <a routerLink="/play/map" routerLinkActive="active" class="btn">Map</a>
          <a routerLink="/play/party" routerLinkActive="active" class="btn">Party</a>
          <a routerLink="/" class="btn subtle">Menu</a>
        </nav>
      </header>
      <main class="screen"><router-outlet /></main>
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
  private readonly router = inject(Router);

  constructor() {
    if (!this.session.scenario()) void this.router.navigateByUrl('/');
  }

  protected progress(): number {
    const deadline = this.session.act()?.deadlineMinute;
    if (!deadline) return 0;
    return Math.min(100, (this.session.minutes() / deadline) * 100);
  }
}
