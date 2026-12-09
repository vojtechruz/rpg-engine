import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import type { MapPlace } from '@rpg-engine/core';
import { AssetImage } from '../content/asset-image';
import { assetUrl } from '../content/assets';
import { ContentService } from '../content/content.service';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import { GameSessionService } from '../session/game-session.service';
import { DigitKeys } from '../shell/digit-keys';

/**
 * Act map on the skeleton of play (design bible 06): the map painting whole with the places as
 * nodes positioned by `mapPosition`; beside it where the party is, the places as numbered
 * options (the same travel as a node) and the timed events. Travel leaves the current room first.
 */
@Component({
  selector: 'app-map-view',
  imports: [TextPipe, UiPipe, AssetImage, DigitKeys],
  template: `
    <div class="play-cols" appDigitKeys>
      <section class="play-main">
        <div class="scene-box">
        <app-asset-image class="image-frame scene-frame map" [src]="mapUrl()" [alt]="session.act()?.name | t" [label]="session.act()?.map ?? ('map.placeholder' | ui)">
          @for (p of session.map(); track p.location.id) {
            <button
              type="button"
              class="node"
              [class.current]="p.current"
              [class.visited]="p.visited"
              [style.left.%]="(p.location.mapPosition?.x ?? 0.5) * 100"
              [style.top.%]="(p.location.mapPosition?.y ?? 0.5) * 100"
              (click)="travelTo(p)"
              [disabled]="blocked(p)"
            >
              <strong>{{ p.location.name | t }}</strong>
              <span class="muted small">
                @if (p.current) { {{ 'map.here' | ui }} } @else { {{ 'common.min' | ui: { n: costTo(p) } }} @if (!p.visited) { · {{ 'map.unvisited' | ui }} } }
              </span>
            </button>
          }
        </app-asset-image>
        </div>
      </section>
      <aside class="play-side">
        <div class="panel">
          <strong>{{ session.place()?.name | t }}</strong>
          <p class="muted small">{{ session.place()?.description | t }}</p>
          @if (session.location()?.kind === 'room') {
            <span class="muted small">{{ 'map.leavesFirst' | ui }}</span>
          }
        </div>
        <div class="panel">
          <strong>{{ 'map.places' | ui }}</strong>
          @for (p of session.map(); track p.location.id) {
            <button type="button" class="btn opt" [class.current]="p.current" (click)="travelTo(p)" [disabled]="blocked(p)">
              <span>{{ p.location.name | t }}</span>
              <span class="muted small">
                @if (p.current) { {{ 'map.here' | ui }} } @else { {{ 'common.min' | ui: { n: costTo(p) } }} @if (!p.visited) { · {{ 'map.unvisited' | ui }} } }
              </span>
            </button>
          }
        </div>
        <div class="panel">
          <strong>{{ 'map.timedEvents' | ui }}</strong>
          @for (event of session.scenario()?.timedEvents ?? []; track event.id) {
            <span class="small" [class.muted]="fired(event.id)">{{ clockAt(event.atMinute) }} · {{ event.id }} @if (fired(event.id)) { · {{ 'map.passed' | ui }} }</span>
          }
        </div>
      </aside>
    </div>
  `,
})
export class MapView {
  protected readonly session = inject(GameSessionService);
  private readonly router = inject(Router);
  private readonly content = inject(ContentService);
  /** The act's map painting; without one the nodes sit on the plain surface. */
  protected readonly mapUrl = computed(() => assetUrl(this.content.scenarioDir(), this.session.act()?.map));

  /** No travel to where the party is, while something waits for an answer, or without a route. */
  protected blocked(p: MapPlace): boolean {
    return p.current || this.session.pending() !== undefined || this.session.routeCost(p.location.id) === undefined;
  }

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
