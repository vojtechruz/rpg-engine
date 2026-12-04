import { Component, inject } from '@angular/core';
import { TextPipe } from '../content/text.pipe';
import { GameSessionService } from '../session/game-session.service';

/** Placeholder: shows the universe's archetypes until characters exist in the engine. */
@Component({
  selector: 'app-party-view',
  imports: [TextPipe],
  template: `
    <div class="panel">
      <strong>Archetypes available in {{ session.universe()?.name | t }}</strong>
      <p class="muted small">Party and character sheets come with the engine. This lists the universe data.</p>
      <div class="cards">
        @for (a of session.universe()?.archetypes ?? []; track a.id) {
          <div class="card">
            <div class="portrait"></div>
            <strong>{{ a.name | t }}</strong>
            <span class="small">{{ a.description | t }}</span>
            <span class="muted small">{{ skillSummary(a.skills) }}</span>
          </div>
        }
      </div>
    </div>
  `,
})
export class PartyView {
  protected readonly session = inject(GameSessionService);

  protected skillSummary(skills: Record<string, number>): string {
    return Object.entries(skills)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k, v]) => `${k} ${v}`)
      .join(' · ');
  }
}
