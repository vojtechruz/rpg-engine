import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { LocalizedText, TimedEvent } from '@rpg-engine/content-schema';
import type { MapPlace } from '@rpg-engine/core';
import { AssetImage } from '../content/asset-image';
import { assetUrl } from '../content/assets';
import { ContentService } from '../content/content.service';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import { GameSessionService } from '../session/game-session.service';
import { DigitKeys } from '../shell/digit-keys';
import { durationText } from '../shell/game-shell';
import { ThemeService } from '../theme/theme.service';

export interface EventRow {
  id: string;
  name: LocalizedText;
  atMinute: number;
  /** Game minutes until it happens; 0 once it has. */
  left: number;
  /** `soon` and `near` follow the clock's low and critical thresholds (05 `controls.clock`). */
  state: 'ahead' | 'soon' | 'near' | 'passed';
}

/**
 * The events the party knows about (those with a name), the coming ones first in the order they
 * happen, the passed ones after them.
 */
export function eventRows(events: readonly TimedEvent[], nowMinutes: number, thresholds: { low: number; critical: number }): EventRow[] {
  const rows = events
    .filter((e) => e.name !== undefined)
    .map((e): EventRow => {
      const left = Math.max(0, e.atMinute - nowMinutes);
      const state = left === 0 ? 'passed' : left < thresholds.critical ? 'near' : left < thresholds.low ? 'soon' : 'ahead';
      return { id: e.id, name: e.name!, atMinute: e.atMinute, left, state };
    });
  const order = (r: EventRow) => (r.state === 'passed' ? 1 : 0);
  return rows.sort((a, b) => order(a) - order(b) || a.atMinute - b.atMinute);
}

export interface RouteLine {
  to: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** Lines in percent of the map from the current place to each place `open` lets the party reach. */
export function routeLines(places: MapPlace[], open: (p: MapPlace) => boolean): RouteLine[] {
  const at = (p: MapPlace) => ({ x: (p.location.mapPosition?.x ?? 0.5) * 100, y: (p.location.mapPosition?.y ?? 0.5) * 100 });
  const here = places.find((p) => p.current);
  if (!here) return [];
  const from = at(here);
  return places
    .filter((p) => !p.current && open(p))
    .map((p) => ({ to: p.location.id, x1: from.x, y1: from.y, x2: at(p).x, y2: at(p).y }));
}

/**
 * Act map on the skeleton of play (design bible 06): the map painting whole with the places as
 * pins with a tag, positioned by `mapPosition`, and the open ways drawn from the party's pin; beside it where the party is, the places as numbered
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
          <svg class="map-routes" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            @for (r of routes(); track r.to) {
              <line class="under" [attr.x1]="r.x1" [attr.y1]="r.y1" [attr.x2]="r.x2" [attr.y2]="r.y2" />
              <line [attr.x1]="r.x1" [attr.y1]="r.y1" [attr.x2]="r.x2" [attr.y2]="r.y2" />
            }
          </svg>
          @for (p of session.map(); track p.location.id) {
            <button
              type="button"
              class="node"
              [class.current]="p.current"
              [class.visited]="p.visited"
              [class.shown]="shownId() === p.location.id"
              (mouseenter)="shownId.set(p.location.id)"
              (mouseleave)="shownId.set(undefined)"
              (focus)="shownId.set(p.location.id)"
              (blur)="shownId.set(undefined)"
              [style.left.%]="(p.location.mapPosition?.x ?? 0.5) * 100"
              [style.top.%]="(p.location.mapPosition?.y ?? 0.5) * 100"
              (click)="travelTo(p)"
              [disabled]="blocked(p)"
            >
              <span class="node-pin" aria-hidden="true"></span>
              <span class="node-tag">
                <strong>{{ p.location.name | t }}</strong>
                <span class="muted small">
                  @if (p.current) { {{ 'map.here' | ui }} } @else { {{ 'common.min' | ui: { n: costTo(p) } }} @if (!p.visited) { · {{ 'map.unvisited' | ui }} } }
                </span>
              </span>
            </button>
          }
        </app-asset-image>
        </div>
      </section>
      <aside class="play-side">
        @if (events().length > 0) {
          <div class="panel map-events">
            <strong>{{ 'map.timedEvents' | ui }}</strong>
            @for (e of events(); track e.id) {
              <div class="row between small map-event" [class.soon]="e.state === 'soon'" [class.near]="e.state === 'near'" [class.muted]="e.state === 'passed'">
                <span><span class="event-hour">{{ clockAt(e.atMinute) }}</span> {{ e.name | t }}</span>
                <span class="event-left">@if (e.state === 'passed') { {{ 'map.passed' | ui }} } @else { {{ 'map.in' | ui: { t: duration(e.left) } }} }</span>
              </div>
            }
          </div>
        }
        @if (shown(); as p) {
          <div class="panel place-card" [class.unvisited]="!p.visited && !p.current">
            @if (placeImage(p.location.image); as img) { <app-asset-image class="place-picture" [src]="img" [alt]="p.location.name | t" /> }
            <div class="row between">
              <strong class="place-name">{{ p.location.name | t }}</strong>
              <span class="muted small">
                @if (p.current) { {{ 'map.here' | ui }} } @else { {{ 'common.min' | ui: { n: costTo(p) } }} @if (!p.visited) { · {{ 'map.unvisited' | ui }} } }
              </span>
            </div>
            <p class="muted small">{{ p.location.description | t }}</p>
            @if (p.current && session.location()?.kind === 'room') {
              <span class="muted small">{{ 'map.leavesFirst' | ui }}</span>
            }
          </div>
        }
        <div class="panel">
          <strong>{{ 'map.places' | ui }}</strong>
          @if (session.pending() !== undefined) { <span class="why-not small">{{ 'map.answerFirst' | ui }}</span> }
          @for (p of session.map(); track p.location.id) {
            <button type="button" class="btn opt" [class.current]="p.current" (click)="travelTo(p)" [disabled]="blocked(p)"
              (mouseenter)="shownId.set(p.location.id)" (mouseleave)="shownId.set(undefined)" (focus)="shownId.set(p.location.id)" (blur)="shownId.set(undefined)">
              <span>{{ p.location.name | t }}</span>
              <span class="muted small">
                @if (p.current) { {{ 'map.here' | ui }} } @else if (noRoute(p)) { <span class="why-not">{{ 'map.noRoute' | ui }}</span> } @else { {{ 'common.min' | ui: { n: costTo(p) } }} @if (!p.visited) { · {{ 'map.unvisited' | ui }} } }
              </span>
            </button>
          }
        </div>
      </aside>
    </div>
  `,
})
export class MapView {
  protected readonly session = inject(GameSessionService);
  private readonly theme = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly content = inject(ContentService);
  /** The act's map painting; without one the nodes sit on the plain surface. */
  protected readonly mapUrl = computed(() => assetUrl(this.content.scenarioDir(), this.session.act()?.map));

  /** The place under the pointer or the focus, on the map or in the list. */
  protected readonly shownId = signal<string | undefined>(undefined);
  /** The place the side card shows: the one pointed at, else the one the party stands in. */
  protected readonly shown = computed(() => {
    const places = this.session.map();
    const id = this.shownId();
    return places.find((p) => p.location.id === id) ?? places.find((p) => p.current);
  });

  /** The place's own painting, shown large on the side card. */
  protected placeImage(image: string | undefined): string | undefined {
    return assetUrl(this.content.scenarioDir(), image);
  }

  /** The ways open from where the party stands: a line from its pin to every place it can travel to now. */
  protected readonly routes = computed(() => {
    const places = this.session.map();
    this.session.location();
    return routeLines(places, (p) => !this.blocked(p));
  });

  /** No travel to where the party is, while something waits for an answer, or without a route. */
  protected blocked(p: MapPlace): boolean {
    return p.current || this.session.pending() !== undefined || this.session.routeCost(p.location.id) === undefined;
  }

  /** The act's map has the place, but no open way leads there from here. */
  protected noRoute(p: MapPlace): boolean {
    return !p.current && this.session.routeCost(p.location.id) === undefined;
  }

  protected costTo(p: MapPlace): number | string {
    return this.session.routeCost(p.location.id) ?? '?';
  }

  protected travelTo(p: MapPlace): void {
    if (this.session.travelToPlace(p.location.id)) void this.router.navigateByUrl('/play');
  }

  /** The named timed events of the scenario with the time left to each. */
  protected readonly events = computed(() =>
    eventRows(this.session.scenario()?.timedEvents ?? [], this.session.state()?.minutes ?? 0, this.theme.clockThresholds()),
  );

  protected duration(minutes: number): string {
    return durationText(minutes);
  }

  protected clockAt(minute: number): string {
    const s = this.session.scenario();
    if (!s) return '';
    const total = s.startsAt.hour * 60 + s.startsAt.minute + minute;
    return `${String(Math.floor((total % 1440) / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }
}
