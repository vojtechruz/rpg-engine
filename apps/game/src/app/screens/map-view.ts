import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import type { MapPlace } from '@rpg-engine/core';
import { TextPipe } from '../content/text.pipe';
import { GameSessionService } from '../session/game-session.service';

/** Act map: places as nodes positioned by `mapPosition`; travel leaves the current room first. */
@Component({
  selector: 'app-map-view',
  imports: [TextPipe],
  template: `
    <div class="columns">
      <section class="main-col">
        <div class="image-frame map">
          <span class="muted small corner">Act map (image placeholder)</span>
          @for (p of session.map(); track p.location.id) {
            <button
              type="button"
              class="node"
              [class.current]="p.current"
              [class.visited]="p.visited"
              [style.left.%]="(p.location.mapPosition?.x ?? 0.5) * 100"
              [style.top.%]="(p.location.mapPosition?.y ?? 0.5) * 100"
              (click)="travelTo(p)"
              [disabled]="p.current || session.pending() !== undefined || session.routeCost(p.location.id) === undefined"
            >
              <strong>{{ p.location.name | t }}</strong>
              <span class="muted small">
                @if (p.current) { you are here } @else { {{ costTo(p) }} min @if (!p.visited) { · unvisited } }
              </span>
            </button>
          }
        </div>
      </section>
      <aside class="side-col">
        <div class="panel">
          <strong>{{ session.place()?.name | t }}</strong>
          <p class="muted small">{{ session.place()?.description | t }}</p>
          @if (session.location()?.kind === 'room') {
            <span class="muted small">Travelling from the map leaves the building first.</span>
          }
        </div>
        <div class="panel">
          <strong>Timed events</strong>
          @for (event of session.scenario()?.timedEvents ?? []; track event.id) {
            <span class="small" [class.muted]="fired(event.id)">{{ clockAt(event.atMinute) }} · {{ event.id }} @if (fired(event.id)) { · passed }</span>
          }
        </div>
      </aside>
    </div>
  `,
})
export class MapView {
  protected readonly session = inject(GameSessionService);
  private readonly router = inject(Router);

  protected costTo(p: MapPlace): number | string {
    return this.session.routeCost(p.location.id) ?? '?';
  }

  protected travelTo(p: MapPlace): void {
    if (this.session.travelToPlace(p.location.id)) void this.router.navigateByUrl('/play');
  }

  protected fired(id: string): boolean {
    return this.session.state()?.firedEvents.includes(id) ?? false;
  }

  protected clockAt(minute: number): string {
    const s = this.session.scenario();
    if (!s) return '';
    const total = s.startsAt.hour * 60 + s.startsAt.minute + minute;
    return `${String(Math.floor((total % 1440) / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }
}
