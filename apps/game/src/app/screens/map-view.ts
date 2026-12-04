import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import type { Location } from '@rpg-engine/content-schema';
import { TextPipe } from '../content/text.pipe';
import { GameSessionService } from '../session/game-session.service';

/** Act map: places as nodes positioned by `mapPosition`; travel uses the current place's exits. */
@Component({
  selector: 'app-map-view',
  imports: [TextPipe],
  template: `
    <div class="columns">
      <section class="main-col">
        <div class="image-frame map">
          <span class="muted small corner">Act map (image placeholder)</span>
          @for (place of session.places(); track place.id) {
            <button
              type="button"
              class="node"
              [class.current]="place.id === session.place()?.id"
              [style.left.%]="(place.mapPosition?.x ?? 0.5) * 100"
              [style.top.%]="(place.mapPosition?.y ?? 0.5) * 100"
              (click)="travelTo(place)"
              [disabled]="place.id === session.place()?.id"
            >
              <strong>{{ place.name | t }}</strong>
              <span class="muted small">
                @if (place.id === session.place()?.id) { you are here } @else { {{ costTo(place) }} min }
              </span>
            </button>
          }
        </div>
      </section>
      <aside class="side-col">
        <div class="panel">
          <strong>Timed events</strong>
          @for (event of session.scenario()?.timedEvents ?? []; track event.id) {
            <span class="small">{{ clockAt(event.atMinute) }} · {{ event.id }}</span>
          }
        </div>
      </aside>
    </div>
  `,
})
export class MapView {
  protected readonly session = inject(GameSessionService);
  private readonly router = inject(Router);

  protected costTo(place: Location): number | string {
    const exit = this.session.place()?.exits.find((e) => e.to === place.id);
    return exit?.costMinutes ?? '?';
  }

  protected travelTo(place: Location): void {
    const exit = this.session.place()?.exits.find((e) => e.to === place.id);
    if (!exit) return;
    this.session.travel(exit);
    void this.router.navigateByUrl('/play');
  }

  protected clockAt(minute: number): string {
    const s = this.session.scenario();
    if (!s) return '';
    const total = s.startsAt.hour * 60 + s.startsAt.minute + minute;
    return `${String(Math.floor((total % 1440) / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }
}
