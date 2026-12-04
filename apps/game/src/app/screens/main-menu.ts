import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { formatIssue } from '@rpg-engine/content-schema';
import { ContentService } from '../content/content.service';
import { TextPipe } from '../content/text.pipe';
import { GameSessionService } from '../session/game-session.service';

@Component({
  selector: 'app-main-menu',
  imports: [TextPipe],
  template: `
    <main class="menu">
      <section class="menu-left">
        <span class="muted">Universe: {{ content.universe()?.name | t }}</span>
        <h1>RPG Engine<br /><small>working title</small></h1>
        <button class="btn primary big" type="button" (click)="newGame()" [disabled]="content.loading()">
          <strong>New campaign</strong>
          <span class="muted">{{ content.scenario()?.name | t }}</span>
        </button>
        <button class="btn big" type="button" disabled>Continue <span class="muted">· no save yet</span></button>
        <button class="btn big" type="button" disabled>Load game</button>
        <button class="btn big" type="button" disabled>Settings</button>
        <span class="muted small">v0.1 skeleton · content loaded from static files and validated in the browser</span>
      </section>
      <section class="menu-right panel">
        <strong>Content</strong>
        @if (content.loading()) {
          <p>Loading content…</p>
        } @else if (content.ready()) {
          <p>
            Universe <strong>{{ content.universe()?.name | t }}</strong>, scenario <strong>{{ content.scenario()?.name | t }}</strong>:
            {{ content.scenario()?.locations?.length }} locations, {{ content.scenario()?.acts?.length }} acts.
          </p>
          <p class="muted">{{ content.scenario()?.summary | t }}</p>
        }
        @if (content.issues().length > 0) {
          <ul class="issues">
            @for (issue of content.issues(); track $index) {
              <li [class.error]="issue.level === 'error'">{{ format(issue) }}</li>
            }
          </ul>
        }
      </section>
    </main>
  `,
})
export class MainMenu {
  protected readonly content = inject(ContentService);
  private readonly session = inject(GameSessionService);
  private readonly router = inject(Router);
  protected readonly format = formatIssue;

  constructor() {
    void this.content.loadDefault();
  }

  protected async newGame(): Promise<void> {
    await this.content.loadDefault();
    const scenario = this.content.scenario();
    if (!scenario) return;
    this.session.start(scenario);
    await this.router.navigateByUrl('/play');
  }
}
