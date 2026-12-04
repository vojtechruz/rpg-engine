import { Component, effect, inject, signal } from '@angular/core';
import type { Clue } from '@rpg-engine/content-schema';
import { TextPipe } from '../content/text.pipe';
import { GameSessionService } from '../session/game-session.service';

/** The investigation screen: image placeholder with clue hotspots, description, exits, log. */
@Component({
  selector: 'app-location-view',
  imports: [TextPipe],
  template: `
    @if (session.location(); as loc) {
      <div class="columns">
        <section class="main-col">
          <div class="image-frame">
            <span class="muted small corner">{{ loc.image ?? 'no image' }}</span>
            @for (clue of loc.clues; track clue.id) {
              <button
                type="button"
                class="hotspot"
                [class.active]="selected()?.id === clue.id"
                [style.left.%]="(clue.position?.x ?? 0.5) * 100"
                [style.top.%]="(clue.position?.y ?? 0.5) * 100"
                [attr.aria-label]="clue.label | t"
                (click)="selected.set(clue)"
              >
                ?
              </button>
            }
          </div>
          <div class="row gap">
            <div class="panel grow">
              <div class="row between">
                <strong class="title">{{ loc.name | t }}</strong>
                <span class="muted small">{{ session.place()?.name | t }} · {{ loc.kind }}</span>
              </div>
              <p>{{ loc.description | t }}</p>
              @if (loc.narration; as n) {
                <p class="narration"><em>Narrator: “{{ n.text | t }}”</em></p>
              }
            </div>
            <div class="panel exits">
              <span class="muted">Exits</span>
              @for (exit of loc.exits; track exit.to) {
                <button type="button" class="btn left" [disabled]="!session.isOpen(exit)" (click)="session.travel(exit)">
                  {{ exit.label ? (exit.label | t) : nameOf(exit.to) }} · {{ exit.costMinutes }} min
                  @if (!session.isOpen(exit) && exit.lockedText) {
                    <span class="muted small">{{ exit.lockedText | t }}</span>
                  }
                </button>
              }
            </div>
          </div>
        </section>
        <aside class="side-col">
          <div class="panel">
            <div class="row between"><strong>Selected clue</strong><span class="muted small">no checks yet, content only</span></div>
            @if (selected(); as clue) {
              <strong>{{ clue.label | t }}</strong>
              @switch (clue.interaction.type) {
                @case ('describe') { <p>{{ clue.interaction.text | t }}</p> }
                @case ('check') {
                  <p>{{ clue.interaction.text | t }}</p>
                  <p class="muted small">Check: {{ clue.interaction.check.skill }}</p>
                }
                @case ('choice') {
                  <p>{{ clue.interaction.text | t }}</p>
                  @for (option of clue.interaction.options; track option.id) {
                    <button type="button" class="btn left between" disabled>
                      <span>{{ option.label | t }}</span>
                      <span class="muted small">{{ option.check?.skill ?? 'no roll' }} · {{ option.costMinutes }} min</span>
                    </button>
                  }
                }
                @case ('dialogue') { <p class="muted">Dialogue: {{ clue.interaction.dialogue }}</p> }
                @case ('combat') { <p>{{ clue.interaction.text | t }}</p><p class="muted">Combat: {{ clue.interaction.combat }}</p> }
              }
              @if (clue.blocksProgress) { <span class="tag">blocks progress</span> }
            } @else {
              <p class="muted">Click a question mark on the image.</p>
            }
          </div>
          <div class="panel grow log">
            <strong>Log</strong>
            @for (line of session.log(); track $index) {
              <span class="small">{{ line }}</span>
            }
          </div>
        </aside>
      </div>
    }
  `,
})
export class LocationView {
  protected readonly session = inject(GameSessionService);
  protected readonly selected = signal<Clue | undefined>(undefined);

  constructor() {
    // A new location means a new set of clues: drop the previous selection.
    effect(() => {
      this.session.locationId();
      this.selected.set(undefined);
    });
  }

  protected nameOf(id: string): string {
    const loc = this.session.scenario()?.locations.find((l) => l.id === id);
    if (!loc) return id;
    return typeof loc.name === 'string' ? loc.name : Object.values(loc.name)[0] ?? id;
  }
}
