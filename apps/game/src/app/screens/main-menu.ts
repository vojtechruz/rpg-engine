import { Component, computed, inject, signal } from '@angular/core';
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
        <button class="btn primary big" type="button" (click)="newGame()" [disabled]="!canStart()">
          <strong>New campaign</strong>
          <span class="muted">{{ content.scenario()?.name | t }} · party of {{ selected().length }}</span>
        </button>
        @if (session.running()) {
          <button class="btn big" type="button" (click)="resume()"><strong>Continue</strong><span class="muted">{{ session.clockText() }}</span></button>
        } @else {
          <button class="btn big" type="button" disabled>Continue <span class="muted">· no save yet</span></button>
        }
        <button class="btn big" type="button" disabled>Load game</button>
        <button class="btn big" type="button" disabled>Settings</button>
        <span class="muted small">v0.1 · content loaded from static files and validated in the browser</span>
      </section>
      <section class="menu-right stack gap">
        <div class="panel">
          <div class="row between">
            <strong>Party</strong>
            <span class="muted small">pick {{ partySize().min }}–{{ partySize().max }} archetypes · the first one is the main character</span>
          </div>
          <div class="cards">
            @for (a of content.universe()?.archetypes ?? []; track a.id) {
              <button type="button" class="card selectable" [class.selected]="selected().includes(a.id)" (click)="toggle(a.id)">
                <div class="portrait"></div>
                <strong>{{ a.name | t }} @if (selected()[0] === a.id) { <span class="tag">main</span> }</strong>
                <span class="small">{{ a.description | t }}</span>
                <span class="muted small">{{ skillSummary(a.skills) }}</span>
              </button>
            }
          </div>
        </div>
        <div class="panel">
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
          @if (session.error(); as error) {
            <p class="error">{{ error }}</p>
          }
        </div>
      </section>
    </main>
  `,
})
export class MainMenu {
  protected readonly content = inject(ContentService);
  protected readonly session = inject(GameSessionService);
  private readonly router = inject(Router);
  protected readonly format = formatIssue;
  protected readonly selected = signal<string[]>(['investigator', 'fighter']);
  protected readonly partySize = computed(() => this.content.scenario()?.partySize ?? { min: 1, max: 4 });
  protected readonly canStart = computed(() => {
    const n = this.validSelection().length;
    return this.content.ready() && n >= this.partySize().min && n <= this.partySize().max;
  });

  constructor() {
    void this.content.loadDefault();
  }

  protected toggle(id: string): void {
    this.selected.update((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  protected async newGame(): Promise<void> {
    await this.content.loadDefault();
    const party = this.validSelection();
    if (this.session.start(party.map((archetype, i) => ({ archetype, main: i === 0 })))) {
      await this.router.navigateByUrl('/play');
    }
  }

  protected async resume(): Promise<void> {
    await this.router.navigateByUrl('/play');
  }

  protected skillSummary(skills: Record<string, number>): string {
    return Object.entries(skills)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k, v]) => `${k} ${v}`)
      .join(' · ');
  }

  private validSelection(): string[] {
    const archetypes = this.content.universe()?.archetypes ?? [];
    return this.selected().filter((id) => archetypes.some((a) => a.id === id));
  }
}
