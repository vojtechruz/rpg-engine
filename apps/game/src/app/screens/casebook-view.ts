import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { CaseClue, CasePlace } from '@rpg-engine/core';
import { assetUrl } from '../content/assets';
import { ContentService } from '../content/content.service';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import type { UiKey } from '../i18n/ui-strings';
import { UiTextService } from '../i18n/ui-text.service';
import { GameSessionService } from '../session/game-session.service';
import { SfxService } from '../sfx/sfx.service';
import { ClueRecordView } from './clue-record';
import { cropPosition } from './location-view';

interface Chosen {
  place: CasePlace;
  entry: CaseClue;
}

/**
 * The casebook on the skeleton of play (design bible 06): the places the party has been to, each
 * with the clues it knows of there and where they stand, and beside them what the party has
 * established, oldest first. A clue opens its record; one that waits in the room the party
 * stands in can be gone to. It never tells of a clue the party has not noticed and counts
 * nothing, so an empty place says only that nothing is known there yet.
 */
@Component({
  selector: 'app-casebook-view',
  imports: [TextPipe, UiPipe, ClueRecordView],
  host: { '(document:keydown.escape)': 'escape($event)' },
  template: `
    @if (session.casebook(); as book) {
      <div class="play-cols casebook">
        <section class="play-main case-places">
          <div class="row between case-head">
            <h2 class="title">{{ 'case.title' | ui }}</h2>
            <span class="muted small">{{ session.scenario()?.name | t }}</span>
          </div>
          <div class="case-grid">
            @for (p of book.places; track p.location.id) {
              <article class="panel case-place" [class.current]="p.current">
                <div class="row case-place-head">
                  <span class="case-thumb" aria-hidden="true" [style.background-image]="placeImage(p)"></span>
                  <div class="stack">
                    <strong class="clue-title">{{ p.location.name | t }}</strong>
                    @if (p.current) { <span class="small-caps">{{ 'map.here' | ui }}</span> }
                  </div>
                </div>
                @for (c of p.clues; track c.clue.id) {
                  <button type="button" class="case-clue" [class]="c.status" [class.selected]="chosen()?.entry?.clue?.id === c.clue.id" (click)="chosenId.set(c.clue.id)">
                    <span class="case-mark" aria-hidden="true">{{ c.status === 'resolved' ? '✓' : '?' }}</span>
                    <span class="case-clue-name">{{ c.status === 'glimpsed' ? (c.glimpsedText | t) : (c.clue.label | t) }}</span>
                    <span class="muted small">{{ standing(c) }}</span>
                  </button>
                } @empty {
                  <p class="muted small case-none">{{ 'case.nothingKnown' | ui }}</p>
                }
              </article>
            }
          </div>
        </section>
        <aside class="play-side">
          @if (chosen(); as s) {
            <div class="panel result case-detail">
              <span class="small-caps">{{ 'clue.kicker' | ui }} · {{ s.place.location.name | t }}@if (areaOf(s); as a) { · {{ a.label | t }} }</span>
              <div class="clue-head">
                <span class="clue-photo" aria-hidden="true" [class.own]="!!s.entry.clue.image" [style.background-image]="clueImage(s)" [style.background-position]="cluePosition(s)"></span>
                <div class="stack">
                  <strong class="clue-title">{{ s.entry.status === 'glimpsed' ? (s.entry.glimpsedText | t) : (s.entry.clue.label | t) }}</strong>
                  <span class="muted small">{{ statusKey(s.entry) | ui }}</span>
                </div>
              </div>
              @if (s.entry.record; as r) {
                <app-clue-record [clue]="s.entry.clue.id" [record]="r" [resolved]="s.entry.status === 'resolved'" [still]="true" />
              } @else {
                <p class="muted">{{ (s.entry.status === 'glimpsed' ? 'case.glimpsedNote' : 'case.waitingNote') | ui }}</p>
              }
              @if (s.place.current && s.entry.status !== 'glimpsed') {
                <button type="button" class="btn opt" (click)="goTo(s)">{{ 'case.goToClue' | ui }}</button>
              }
              <button type="button" class="btn opt leave" (click)="chosenId.set(undefined)">{{ 'case.backToFindings' | ui }}</button>
            </div>
          } @else {
            <div class="panel case-findings">
              <strong class="clue-title">{{ 'case.findings' | ui }}</strong>
              @for (f of book.findings; track f.clue.id) {
                <button type="button" class="case-finding" (click)="chosenId.set(f.clue.id)">
                  <span class="small-caps">{{ when(f.at) }} · {{ f.location.name | t }}</span>
                  <span class="clue-said">{{ f.text | t }}</span>
                  <span class="muted small">{{ f.clue.label | t }}</span>
                </button>
              } @empty {
                <p class="muted">{{ 'case.noFindings' | ui }}</p>
              }
            </div>
            <p class="muted small case-hint">{{ 'case.hint' | ui }}</p>
          }
        </aside>
      </div>
    }
  `,
})
export class CasebookView {
  protected readonly session = inject(GameSessionService);
  private readonly content = inject(ContentService);
  private readonly router = inject(Router);
  private readonly ui = inject(UiTextService);

  constructor() {
    // The casebook opens like a notebook (design bible 11).
    inject(SfxService).play(['page']);
  }

  protected readonly chosenId = signal<string | undefined>(undefined);
  protected readonly chosen = computed<Chosen | undefined>(() => {
    const id = this.chosenId();
    if (id === undefined) return undefined;
    for (const place of this.session.casebook()?.places ?? []) {
      const entry = place.clues.find((c) => c.clue.id === id);
      if (entry) return { place, entry };
    }
    return undefined;
  });

  private url(path: string | undefined): string | undefined {
    const url = assetUrl(this.content.scenarioDir(), path);
    return url === undefined ? undefined : `url("${url}")`;
  }
  protected placeImage(p: CasePlace): string | undefined {
    return this.url(p.location.image);
  }
  /** The clue's own close painting, else the print cut from the place's painting around its mark. */
  protected clueImage(s: Chosen): string | undefined {
    return this.url(s.entry.clue.image ?? this.areaOf(s)?.image ?? s.place.location.image);
  }
  protected cluePosition(s: Chosen): string | undefined {
    if (s.entry.clue.image) return undefined;
    const area = this.areaOf(s);
    // A clue of an area lies on the area's painting; without one, the area's mark on the room says where.
    const at = area && !area.image ? area.position : s.entry.clue.position;
    return cropPosition(at?.x ?? 0.5, at?.y ?? 0.5);
  }
  protected areaOf(s: Chosen) {
    return s.entry.clue.area === undefined ? undefined : s.place.location.areas.find((a) => a.id === s.entry.clue.area);
  }

  protected statusKey(c: CaseClue): UiKey {
    return c.status === 'resolved' ? 'case.resolved' : c.status === 'glimpsed' ? 'case.glimpsed' : c.record ? 'case.tried' : 'case.waiting';
  }
  /** Beside a clue's name: when it was examined, or that it waits. */
  protected standing(c: CaseClue): string {
    return c.record ? this.when(c.record.ended) : '';
  }
  protected when(minute: number): string {
    return this.ui.t('case.when', { day: this.session.dayAt(minute), time: this.session.clockAt(minute) });
  }

  protected goTo(s: Chosen): void {
    void this.router.navigate(['/play'], { queryParams: { clue: s.entry.clue.id } });
  }

  /** Escape first lets go of the chosen clue; the shell's own Escape then leads back to the room. */
  protected escape(event: Event): void {
    if (event.defaultPrevented || this.chosenId() === undefined) return;
    event.preventDefault();
    this.chosenId.set(undefined);
  }
}
