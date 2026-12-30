import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import type { Degree } from '@rpg-engine/content-schema';
import type { Area, Enemy } from '@rpg-engine/content-schema';
import type { AreaView, AssetSource, CheckPreview, ClueView, LocationView as LocationViewModel } from '@rpg-engine/core';
import { remainsFigure } from '@rpg-engine/core';
import { ActivatedRoute } from '@angular/router';
import { AssetImage } from '../content/asset-image';
import { assetUrl } from '../content/assets';
import { ContentService } from '../content/content.service';
import { LanguageService } from '../content/language.service';
import { oddsText } from '../content/odds';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import { WhyNot } from '../shell/why-not';
import { UiTextService } from '../i18n/ui-text.service';
import type { UiKey } from '../i18n/ui-strings';
import { GameSessionService } from '../session/game-session.service';
import { DigitKeys } from '../shell/digit-keys';
import { LogLinePipe } from '../session/log-line.pipe';
import type { TipTopic } from '../tip/tip';
import { TipDirective } from '../tip/tip.directive';
import { TradePanel } from '../trade/trade-panel';
import { TradeTable } from '../trade/trade-table';

/**
 * The investigation screen (design bible 06, variant B): the location painting whole in 3:2 with
 * nothing over it but the clue marks, the exits in a row under it; beside it the description,
 * the selected clue (or the pending dialogue or event) with numbered options, and the log.
 */import { CheckRoll } from './check-roll';
import { ClueRecordView } from './clue-record';

export interface SceneChange {
  turn: 'a' | 'b' | undefined;
  from: string | undefined;
  far: boolean;
}

/** What the painting does when the party moves from `was` to `now`; the same painting changes nothing. */
export function sceneChange(
  last: SceneChange,
  was: { url: string | undefined; place: string | undefined },
  now: { url: string | undefined; place: string | undefined },
): SceneChange {
  if (was.url === now.url) return last;
  const far = was.place !== now.place;
  return { turn: last.turn === 'a' ? 'b' : 'a', far, from: far || was.url === undefined ? undefined : `url("${was.url}")` };
}

/**
 * The painting the screen showed last. It outlives the screen: a journey goes over the map,
 * which replaces this screen, and the arrival must still know where the party came from.
 */
let lastShown: { url: string | undefined; place: string | undefined } | undefined;

/** How much a clue's photograph magnifies the 3:2 painting, across and down a square print. */
const PHOTO_ZOOM = { x: 3.2, y: (3.2 * 2) / 3 };

/**
 * The background position that puts the point (x, y) of the painting, both 0-1, in the middle
 * of a print magnified by PHOTO_ZOOM; near an edge the print stops at the painting's edge.
 */
export function cropPosition(x: number, y: number): string {
  const at = (p: number, zoom: number) => Math.round(Math.min(1, Math.max(0, (p * zoom - 0.5) / (zoom - 1))) * 1000) / 10;
  return `${at(x, PHOTO_ZOOM.x)}% ${at(y, PHOTO_ZOOM.y)}%`;
}

/** A view as a CSS background: the image, where it is pushed in (when it is), and whether it is a crop. */
interface Ground {
  image: string | undefined;
  position: string | undefined;
  crop: boolean;
}

/** How much an open clue without its own painting pushes the location's painting in. */
const NEAR_ZOOM = 2.5;

/** The background position that centres the point (x, y) of the painting, both 0-1, at NEAR_ZOOM. */
export function nearPosition(x: number, y: number): string {
  const at = (p: number) => Math.round(Math.min(1, Math.max(0, (p * NEAR_ZOOM - 0.5) / (NEAR_ZOOM - 1))) * 1000) / 10;
  return `${at(x)}% ${at(y)}%`;
}

@Component({
  selector: 'app-location-view',
  imports: [TextPipe, UiPipe, LogLinePipe, AssetImage, TipDirective, DigitKeys, CheckRoll, WhyNot, ClueRecordView, TradePanel, TradeTable],
  host: { '(document:keydown.escape)': 'leaveClue($event)' },
  template: `
    @if (session.view(); as view) {
      <div class="play-cols" appDigitKeys>
        <section class="play-main">
          <div class="scene-box">
          <app-asset-image class="image-frame scene-frame" [class.clue-open]="!!open() || !!area()" [class.scene-a]="change().turn === 'a'" [class.scene-b]="change().turn === 'b'" [class.scene-far]="change().far" [style.background-image]="change().from" [src]="imageUrl()" [alt]="view.location.name | t" [label]="view.location.image ?? ('loc.noImage' | ui)">
            @if (session.trade()) {
              <app-trade-table />
            } @else if (open(); as o) {
              <span class="clue-near" [class.crop]="nearGround(o).crop" aria-hidden="true" [style.background-image]="nearGround(o).image" [style.background-position]="nearGround(o).position"></span>
              <button type="button" class="btn clue-back" (click)="closeClue()">← {{ 'clue.back' | ui: { place: (backName(view) | t) } }} <kbd>Esc</kbd></button>
              <span class="clue-inset" aria-hidden="true" [style.background-image]="inset(o).image"><i [style.left.%]="inset(o).x * 100" [style.top.%]="inset(o).y * 100"></i></span>
              <span class="clue-plate"><span class="small-caps">{{ 'clue.kicker' | ui }} · {{ backName(view) | t }}</span><strong>{{ o.clue.label | t }}</strong></span>
            } @else {
              @if (area(); as a) {
                <span class="clue-near" [class.crop]="areaGround(a.area).crop" aria-hidden="true" [style.background-image]="areaGround(a.area).image" [style.background-position]="areaGround(a.area).position"></span>
                <button type="button" class="btn clue-back" (click)="areaId.set(undefined)">← {{ 'clue.back' | ui: { place: (view.location.name | t) } }} <kbd>Esc</kbd></button>
                <span class="clue-inset" aria-hidden="true" [style.background-image]="photoImage()"><i [style.left.%]="(a.area.position?.x ?? 0.5) * 100" [style.top.%]="(a.area.position?.y ?? 0.5) * 100"></i></span>
                <span class="clue-plate"><span class="small-caps">{{ view.location.name | t }}</span><strong>{{ a.area.label | t }}{{ times(a) }}</strong></span>
              } @else {
                @for (a of view.areas; track a.area.id) {
                  @if (a.remains; as r) {
                    <button
                      type="button"
                      class="fallen"
                      [class.resolved]="a.done"
                      [class.stand-in]="!r.enemy.remains?.image"
                      [class.alive]="r.state.alive"
                      [style.left.%]="(a.area.position?.x ?? 0.5) * 100"
                      [style.top.%]="(a.area.position?.y ?? 0.5) * 100"
                      [style.--fallen-size]="r.state.size ?? 1"
                      [attr.aria-label]="(a.area.label | t) + times(a) + (a.done ? ' · ' + ('clue.examined' | ui) : '')"
                      [appTip]="areaTip((a.area.label | t) + times(a), a.done, true)"
                      (click)="areaId.set(a.area.id)"
                    >
                      <img [src]="fallenImage(r)" alt="" />
                      @if (r.state.count > 1) { <span class="fallen-count">×{{ r.state.count }}</span> }
                    </button>
                  } @else {
                  <button
                    type="button"
                    class="hotspot area"
                    [class.pictured]="!!markImages().area"
                    [class.resolved]="a.done"
                    [style.left.%]="(a.area.position?.x ?? 0.5) * 100"
                    [style.top.%]="(a.area.position?.y ?? 0.5) * 100"
                    [attr.aria-label]="(a.area.label | t) + (a.done ? ' · ' + ('clue.examined' | ui) : '')"
                    [appTip]="areaTip(a.area.label | t, a.done)"
                    (click)="areaId.set(a.area.id)"
                  >
                    @if (markImages().area; as src) {
                      <img class="mark-img" [src]="src" alt="" />
                    } @else {
                      <span class="mark-glyph"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /></svg></span>
                    }
                  </button>
                  }
                }
              }
              @for (c of marks(); track c.clue.id) {
                <button
                  type="button"
                  class="hotspot"
                  [class.pictured]="!!markImages().clue"
                  [class.resolved]="c.display === 'resolved'"
                  [style.left.%]="(c.clue.position?.x ?? 0.5) * 100"
                  [style.top.%]="(c.clue.position?.y ?? 0.5) * 100"
                  [attr.aria-label]="(c.clue.label | t) + (c.display === 'resolved' ? ' · ' + ('clue.examined' | ui) : '')"
                  [appTip]="clueTip(c.display, (c.clue.label | t))"
                  (click)="openId.set(c.clue.id)"
                >
                  @if (markImages().clue; as src) {
                    <img class="mark-img" [src]="src" alt="" />
                  } @else {
                    <span class="mark-glyph">{{ c.display === 'resolved' ? '✓' : '?' }}</span>
                  }
                </button>
              }
            }
          </app-asset-image>
          </div>
          <nav class="exits-row" [class.waiting]="!!open() || !!area()" [attr.aria-label]="'loc.exits' | ui">
            @for (e of view.exits; track e.exit.to) {
              <button type="button" class="btn exit exit-card" [class.unvisited]="!e.visited" [disabled]="!e.open || busy() || !!open() || !!area()" (click)="session.travel(e.exit.to)">
                <app-asset-image class="exit-thumb" [src]="exitImage(e.target.image)" />
                <span class="exit-body">
                  <span class="exit-name">{{ e.exit.label ? (e.exit.label | t) : (e.target.name | t) }}</span>
                  <span class="muted small">{{ 'common.min' | ui: { n: e.exit.costMinutes } }}</span>
                  @if (!e.open) { <app-why-not [text]="e.lockedText" /> }
                </span>
              </button>
            }
          </nav>
        </section>
        <aside class="play-side">
          @if (!open() && area(); as a) {
          <div class="panel">
            <div class="row between">
              <strong class="title">{{ a.area.label | t }}{{ times(a) }}</strong>
              <span class="muted small">{{ view.location.name | t }}</span>
            </div>
            @if (a.area.description; as d) { <p>{{ d | t }}</p> }
            <button type="button" class="btn opt leave" (click)="areaId.set(undefined)">{{ 'clue.back' | ui: { place: (view.location.name | t) } }}</button>
          </div>
          } @else if (!open()) {
          <div class="panel">
            <div class="row between">
              <strong class="title">{{ view.location.name | t }}</strong>
              <span class="muted small">{{ session.place()?.name | t }} · {{ kindKey(view.location.kind) | ui }}</span>
            </div>
            <p>{{ view.location.description | t }}</p>
            @if (view.location.narration; as n) {
              <p class="narration"><em>{{ 'loc.narrator' | ui }}: “{{ n.text | t }}”</em></p>
            }
          </div>
          }
          @if (session.pending(); as pending) {
            @switch (pending.type) {
              @case ('dialogue') {
                @if (session.dialogue(); as dlg) {
                  <div class="panel focus">
                    <div class="row between">
                      <span class="row gap">
                        @if (dlg.npc.portrait; as p) {
                          <app-asset-image class="portrait npc" [src]="scenarioAsset(p)" [alt]="dlg.npc.name | t" />
                        }
                        <strong>{{ dlg.npc.name | t }}</strong>
                      </span>
                      <span class="muted small">{{ 'loc.dialogue' | ui }}</span>
                    </div>
                    <p>{{ dlg.text | t }}</p>
                    @for (o of dlg.options; track o.index) {
                      <button type="button" class="btn opt" [disabled]="!o.available" (click)="session.dialogueChoose(o.index)">
                        <span class="opt-text"><span>{{ o.label | t }}</span>@if (!o.available) { <app-why-not [text]="o.unavailableText" [shortfall]="o.shortfall" /> }</span>
                        @if (o.check; as ch) { <span class="muted small">{{ oddsText(ch) }}</span> }
                      </button>
                    }
                    @if (dlg.options.length === 0) {
                      <button type="button" class="btn opt" (click)="session.endDialogue()">{{ 'loc.continue' | ui }}</button>
                    }
                  </div>
                }
              }
              @case ('trade') {
                <app-trade-panel />
              }
              @case ('event') {
                @if (session.options({ event: pending.event }); as opts) {
                  <div class="panel focus">
                    <div class="row between"><strong>{{ 'loc.somethingHappens' | ui }}</strong><span class="muted small">{{ 'loc.event' | ui }}</span></div>
                    <p>{{ opts.text | t }}</p>
                    @for (o of opts.options; track o.option.id) {
                      <button type="button" class="btn opt" [disabled]="!o.available" (click)="session.choose({ event: pending.event }, o.option.id)">
                        <span class="opt-text">
                          <span>{{ o.option.label | t }} @if (o.option.hint) { <span class="muted small">· {{ o.option.hint | t }}</span> }</span>
                          @if (!o.available) { <app-why-not [text]="o.unavailableText" [shortfall]="o.shortfall" /> }
                        </span>
                        <span class="muted small">{{ o.check ? oddsText(o.check) : ('loc.noRoll' | ui) }} · {{ 'common.min' | ui: { n: o.costMinutes } }}</span>
                      </button>
                    }
                  </div>
                }
              }
            }
          } @else {
            <div class="panel clue-pane" [class.result]="!!open()">
              @if (open(); as c) {
                <div class="row between">
                  <strong class="clue-title">{{ c.clue.label | t }}</strong>
                  @if (c.clue.blocksProgress && c.display === 'available' && c.phase === 'act') { <span class="tag">{{ 'loc.blocks' | ui }}</span> }
                </div>
                @if (c.record; as r) {
                  <app-clue-record [clue]="c.clue.id" [record]="r" [resolved]="c.display === 'resolved'" />
                } @else if (c.phase === 'act' && noteText(c); as text) {
                  <p class="clue-said">{{ text | t }}</p>
                }
                @if (c.retryHint; as hint) {
                  <p class="clue-hint muted">{{ hint | t }}</p>
                }
                @if (c.display === 'available' && c.ready && c.phase === 'look') {
                  <button type="button" class="btn opt" [disabled]="busy()" (click)="investigate(c)">{{ 'loc.lookCloser' | ui }}</button>
                } @else if (c.display === 'available' && c.ready) {
                @switch (c.clue.interaction.type) {
                  @case ('choice') {
                    @if (session.options({ clue: c.clue.id }); as opts) {
                      @for (o of opts.options; track o.option.id) {
                        <button type="button" class="btn opt" [disabled]="!o.available || busy()" (click)="session.choose({ clue: c.clue.id }, o.option.id)">
                          <span class="opt-text">
                            <span>{{ o.option.label | t }} @if (o.option.hint) { <span class="muted small">· {{ o.option.hint | t }}</span> }</span>
                            @if (!o.available) { <app-why-not [text]="o.unavailableText" [shortfall]="o.shortfall" /> }
                          </span>
                          <span class="muted small">{{ o.check ? oddsText(o.check) : ('loc.noRoll' | ui) }} · {{ 'common.min' | ui: { n: o.costMinutes } }}</span>
                        </button>
                      }
                    }
                  }
                  @case ('check') {
                    <div class="check-ahead compact">
                      @if (session.skillScene(c.clue.interaction.check.skill); as sc) { <img class="check-scene" [src]="sc" alt="" /> }
                      @if (session.cluePreview(c.clue.id); as pv) {
                        <p class="muted small">{{ session.characterName(pv.rollerId) | t }} · {{ oddsText(pv) }} · {{ 'common.min' | ui: { n: c.clue.costMinutes } }}</p>
                      }
                    </div>
                    <button type="button" class="btn opt" [disabled]="busy()" (click)="investigate(c)">{{ 'loc.investigate' | ui }}</button>
                  }
                  @case ('describe') {
                    <button type="button" class="btn opt" [disabled]="busy()" (click)="investigate(c)">{{ 'loc.lookCloser' | ui }} @if (c.clue.costMinutes) { · {{ 'common.min' | ui: { n: c.clue.costMinutes } }} }</button>
                  }
                  @case ('dialogue') {
                    <button type="button" class="btn opt" [disabled]="busy()" (click)="investigate(c)">{{ 'loc.talk' | ui }}</button>
                  }
                  @case ('combat') {
                    <button type="button" class="btn opt" [disabled]="busy()" (click)="investigate(c)">{{ 'loc.engage' | ui }}</button>
                  }
                }
                }
                <button type="button" class="btn opt leave" (click)="closeClue()">{{ 'clue.back' | ui: { place: (backName(view) | t) } }}</button>
              } @else {
                <strong>{{ 'loc.selectedClue' | ui }}</strong>
                <p class="muted">{{ 'loc.clickHint' | ui }}</p>
              }
              @if (!open() && found().length > 0) {
                <div class="clue-board">
                  <span class="muted small">{{ 'loc.foundHere' | ui }}</span>
                  @for (f of found(); track f.clue.id) {
                    <button type="button" class="clue-pin" [attr.aria-label]="f.clue.label | t" [appTip]="clueTip('resolved', (f.clue.label | t))" [style.background-image]="pin(f).image" [style.background-position]="pin(f).position" (click)="openId.set(f.clue.id)"></button>
                  }
                </div>
              }
            </div>
          }
          @if (session.lastEvents().length > 0 && !open() && !toldByClue()) {
            <div class="panel result">
              <strong>{{ 'loc.justHappened' | ui }}</strong>
              @for (e of session.lastEvents(); track $index) {
                @if (e.kind === 'check') {
                  <div [class]="'check ' + e.check.degree" [class.with-scene]="!!session.skillScene(e.check.skill)">
                    @if (session.skillScene(e.check.skill); as sc) { <img class="check-scene" [src]="sc" alt="" /> }
                    <div class="row between">
                      <strong>{{ session.characterName(e.check.rollerId) | t }} · {{ session.skillName(e.check.skill) | t }}</strong>
                      <strong class="after-roll">{{ degreeKey(e.check.degree) | ui }}</strong>
                    </div>
                    <app-check-roll [check]="e.check" />
                    <span class="small after-roll">{{ 'loc.rolled' | ui: { roll: e.check.roll, target: e.check.target } }}</span>
                    <span class="muted small">
                      @for (line of e.check.breakdown; track $index) {
                        {{ line.label | t }} {{ line.value > 0 && !$first ? '+' : '' }}{{ line.value }}@if (!$last) { · }
                      }
                    </span>
                    @if (e.text) { <span class="after-roll">{{ e.text | t }}</span> }
                  </div>
                } @else if (e | logLine; as line) {
                  <span class="small after-roll">{{ line }}</span>
                }
              }
            </div>
          }
          <div class="panel log play-log story-log">
            <strong>{{ 'loc.log' | ui }}</strong>
            @for (e of recentLog(); track $index) {
              @if (e | logLine; as line) {
                <span class="small log-line" [class.log-move]="e.kind === 'move'" [class.log-said]="e.kind === 'narration'">
                  <span class="muted log-time">{{ clockAt(e.t) }}</span>
                  <span class="log-text">@if (e.kind === 'check') { <span [class]="'log-mark ' + e.check.degree">{{ degreeKey(e.check.degree) | ui }}</span> {{ e | logLine: true }} } @else { {{ line }} }</span>
                </span>
              }
            }
          </div>
        </aside>
      </div>
    }
  `,
})
export class LocationView {
  protected readonly session = inject(GameSessionService);
  private readonly content = inject(ContentService);

  /** The universe's pictures for the marks on the painting (03 `hotspot_mark`); none keeps the theme's drawn marks. */
  protected readonly markImages = computed(() => {
    const m = this.session.universe()?.hotspotMarks;
    const dir = this.content.universeDir();
    return { clue: assetUrl(dir, m?.clue), area: assetUrl(dir, m?.area) };
  });
  private readonly uiText = inject(UiTextService);
  /** The location image: paths in a scenario are relative to its folder. */
  protected readonly imageUrl = computed(() => assetUrl(this.content.scenarioDir(), this.session.view()?.location.image));
  /** The painting of the place an exit leads to, shown small on the exit. */
  protected exitImage(image: string | undefined): string | undefined {
    return assetUrl(this.content.scenarioDir(), image);
  }
  /**
   * The clue the party stands at (06 "A clue is a state of the scene"): its close view takes the
   * painting's place and the side pane becomes the clue, before it is worked on, while it is,
   * and afterwards as a record. A resolved clue opens the same way.
   */
  private readonly route = inject(ActivatedRoute);
  private first = true;
  private readonly locationId = computed(() => this.session.state()?.locationId);
  protected readonly openId = signal<string | undefined>(undefined);
  protected readonly open = computed<ClueView | undefined>(() => {
    const id = this.openId();
    return this.session.view()?.clues.find((c) => c.clue.id === id && c.display !== 'hidden');
  });
  /** The last action was work on a clue: the clue's own view tells it, so "what just happened" stays out. */
  protected readonly toldByClue = computed(() => {
    const state = this.session.state();
    const count = this.session.lastEvents().length;
    if (!state || count === 0) return false;
    return Object.values(state.clueRecords ?? {}).some((r) => r.to === state.log.length && r.from >= state.log.length - count);
  });
  /**
   * The area the party has stepped up to (06 "An area of a place"): its view takes the painting's
   * place and shows its own clues. A clue of an area keeps that area under it.
   */
  protected readonly areaId = signal<string | undefined>(undefined);
  protected readonly area = computed<AreaView | undefined>(() => {
    const id = this.open()?.clue.area ?? this.areaId();
    return id === undefined ? undefined : this.session.view()?.areas.find((a) => a.area.id === id);
  });
  /** The clue marks of the view the party stands in: the area's, or those of the room itself. */
  protected readonly marks = computed(() => {
    const id = this.area()?.area.id;
    return this.session.view()?.clues.filter((c) => c.clue.area === id) ?? [];
  });
  private areaOf(c: ClueView): Area | undefined {
    return c.clue.area === undefined ? undefined : this.session.view()?.areas.find((a) => a.area.id === c.clue.area)?.area;
  }
  /** Whose folder an area's painting is in: what fallen enemies left is the universe's. */
  private sourceOf(a: Area): AssetSource {
    return this.session.view()?.areas.find((v) => v.area.id === a.id)?.remains ? 'universe' : 'scenario';
  }
  private css(path: string | undefined, source: AssetSource = 'scenario'): string | undefined {
    const url = assetUrl(source === 'universe' ? this.content.universeDir() : this.content.scenarioDir(), path);
    return url === undefined ? undefined : `url("${url}")`;
  }
  /** The fallen figure on the painting; a kind without one lies as its standing figure, laid down. */
  protected fallenImage(r: NonNullable<AreaView['remains']>): string | undefined {
    return assetUrl(this.content.universeDir(), remainsFigure(r.state, r.enemy) ?? r.enemy.image);
  }
  /** " ×2" after the name of remains more than one enemy left. */
  protected times(a: AreaView): string {
    return a.remains && a.remains.state.count > 1 ? ` ×${a.remains.state.count}` : '';
  }
  /** An area seen close: its own painting, or the location's pushed in on the area's mark. */
  protected areaGround(a: Area): Ground {
    return a.image ? { image: this.css(a.image, this.sourceOf(a)), position: undefined, crop: false } : { image: this.photoImage(), position: nearPosition(a.position?.x ?? 0.5, a.position?.y ?? 0.5), crop: true };
  }
  /** A clue seen close: its own painting, or the view it lies in (the area's, else the location's) pushed in on its mark. */
  protected nearGround(c: ClueView): Ground {
    if (c.clue.image && (c.clue.imageWhen !== 'found' || c.phase === 'act')) return { image: this.css(c.clue.image, c.source), position: undefined, crop: false };
    const at = nearPosition(c.clue.position?.x ?? 0.5, c.clue.position?.y ?? 0.5);
    const area = this.areaOf(c);
    if (!area) return { image: this.photoImage(), position: at, crop: true };
    return area.image ? { image: this.css(area.image, this.sourceOf(area)), position: at, crop: true } : this.areaGround(area);
  }
  /** The small view an open clue is ringed in: the area it lies in when that has a painting, else the room. */
  protected inset(c: ClueView): { image: string | undefined; x: number; y: number } {
    const area = this.areaOf(c);
    if (area?.image) return { image: this.css(area.image, this.sourceOf(area)), x: c.clue.position?.x ?? 0.5, y: c.clue.position?.y ?? 0.5 };
    const at = area ? area.position : c.clue.position;
    return { image: this.photoImage(), x: at?.x ?? 0.5, y: at?.y ?? 0.5 };
  }
  /** A found clue's print: cut from the view it lies in. */
  protected pin(c: ClueView): { image: string | undefined; position: string } {
    const area = this.areaOf(c);
    if (area?.image) return { image: this.css(area.image, this.sourceOf(area)), position: this.photoPosition(c.clue.position) };
    return { image: this.photoImage(), position: this.photoPosition(area ? area.position : c.clue.position) };
  }
  /** Where "back" from an open clue leads: the area it lies in, else the room. */
  protected backName(view: LocationViewModel) {
    return this.open() ? (this.area()?.area.label ?? view.location.name) : view.location.name;
  }
  protected closeClue(): void {
    this.areaId.set(this.open()?.clue.area);
    this.openId.set(undefined);
  }
  protected areaTip(title: string, done: boolean, fallen = false): TipTopic {
    return { kind: 'text', title, body: this.uiText.t(done ? 'tip.area.done' : fallen ? 'tip.fallen' : 'tip.area') };
  }
  /** The location painting as a CSS image: a clue's photograph is a crop of it around the mark. */
  protected readonly photoImage = computed(() => {
    const url = this.imageUrl();
    return url === undefined ? undefined : `url("${url}")`;
  });
  /** The clues of this place already resolved: pinned as small prints under the selected clue. */
  protected readonly found = computed(() => this.marks().filter((c) => c.display === 'resolved'));
  protected photoPosition(position: { x: number; y: number } | undefined): string {
    return cropPosition(position?.x ?? 0.5, position?.y ?? 0.5);
  }
  /** What the clue's note says before it is touched; a describe or a dialogue clue has only its name. */
  protected noteText(c: ClueView) {
    const i = c.clue.interaction;
    return i.type === 'choice' || i.type === 'check' || i.type === 'combat' ? i.text : undefined;
  }
  protected readonly busy = computed(() => this.session.pending() !== undefined || this.session.ending() !== undefined);
  /** The story log, newest first; while a check's needle moves, the lines of that action wait. */
  protected readonly recentLog = computed(() => {
    const log = this.session.log();
    const held = this.session.rolling() ? this.session.lastEvents().length : 0;
    return log.slice(0, log.length - held).slice(-40).reverse();
  });

  /**
   * The last change of painting (design bible 09): `turn` flips between a and b so the fade
   * starts again on every change; `from` is the painting left, shown under the new one while it
   * fades in; `far` is a journey to another place, which comes up out of the dark instead.
   */
  protected readonly change = signal<SceneChange>({ turn: undefined, from: undefined, far: false });

  constructor() {
    effect(() => {
      const next = { url: this.imageUrl(), place: this.session.place()?.id };
      untracked(() => {
        const was = lastShown;
        if (was) this.change.update((c) => sceneChange(c, was, next));
        lastShown = next;
      });
    });
    // A new location means a new set of clues: drop the previous selection.
    effect(() => {
      this.locationId();
      // The casebook sends the party to a clue of this place: /play?clue=<id>.
      const asked = this.first ? (this.route.snapshot.queryParamMap.get('clue') ?? undefined) : undefined;
      this.first = false;
      this.openId.set(asked);
      this.areaId.set(undefined);
    });
    // A dialogue or a fight that came from a clue keeps that clue open, also after a reload.
    effect(() => {
      const pending = this.session.pending();
      if (pending && pending.type !== 'event' && pending.clue !== undefined) this.openId.set(pending.clue);
    });
  }

  /** Escape leaves the selected clue before it does anything else (the shell's step back comes after). */
  protected leaveClue(event: Event): void {
    if (event.defaultPrevented || this.session.pending() !== undefined || (this.open() === undefined && this.area() === undefined)) return;
    event.preventDefault();
    if (this.open()) this.closeClue();
    else this.areaId.set(undefined);
  }

  /** The hotspot's tooltip: its label (or the glimpsed text) and what its state means. */
  protected clueTip(display: ClueView['display'], title: string): TipTopic {
    return { kind: 'text', title, body: this.uiText.t(`tip.clue.${display}` as UiKey) };
  }

  protected scenarioAsset(path: string): string | undefined {
    return assetUrl(this.content.scenarioDir(), path);
  }

  protected investigate(c: ClueView): void {
    this.session.interact(c.clue.id);
  }

  private readonly language = inject(LanguageService);
  /** How this universe shows investigation odds. */
  protected readonly oddsMode = computed(() => this.session.universe()?.settings.oddsDisplay.investigation ?? 'bands');

  protected oddsText(pv: CheckPreview): string {
    return oddsText(pv, this.oddsMode(), this.language.current());
  }

  protected kindKey(kind: 'place' | 'room'): UiKey {
    return `kind.${kind}`;
  }

  protected degreeKey(degree: Degree): UiKey {
    return `degree.${degree}`;
  }

  protected clockAt(minute: number): string {
    return this.session.clockAt(minute);
  }
}
