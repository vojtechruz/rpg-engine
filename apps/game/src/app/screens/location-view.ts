import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import type { Degree } from '@rpg-engine/content-schema';
import type { CheckPreview, ClueView } from '@rpg-engine/core';
import { AssetImage } from '../content/asset-image';
import { assetUrl } from '../content/assets';
import { ContentService } from '../content/content.service';
import { LanguageService } from '../content/language.service';
import { oddsHint, oddsText } from '../content/odds';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import { UiTextService } from '../i18n/ui-text.service';
import type { UiKey } from '../i18n/ui-strings';
import { GameSessionService } from '../session/game-session.service';
import { DigitKeys } from '../shell/digit-keys';
import { LogLinePipe } from '../session/log-line.pipe';
import type { TipTopic } from '../tip/tip';
import { TipDirective } from '../tip/tip.directive';

/**
 * The investigation screen (design bible 06, variant B): the location painting whole in 3:2 with
 * nothing over it but the clue marks, the exits in a row under it; beside it the description,
 * the selected clue (or the pending dialogue or event) with numbered options, and the log.
 */import { CheckRoll } from './check-roll';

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

@Component({
  selector: 'app-location-view',
  imports: [TextPipe, UiPipe, LogLinePipe, AssetImage, TipDirective, DigitKeys, CheckRoll],
  host: { '(document:keydown.escape)': 'leaveClue($event)' },
  template: `
    @if (session.view(); as view) {
      <div class="play-cols" appDigitKeys>
        <section class="play-main">
          <div class="scene-box">
          <app-asset-image class="image-frame scene-frame" [class.scene-a]="change().turn === 'a'" [class.scene-b]="change().turn === 'b'" [class.scene-far]="change().far" [style.background-image]="change().from" [src]="imageUrl()" [alt]="view.location.name | t" [label]="view.location.image ?? ('loc.noImage' | ui)">
            @for (c of view.clues; track c.clue.id) {
              <button
                type="button"
                class="hotspot"
                [class.active]="selectedId() === c.clue.id"
                [class.glimpsed]="c.display === 'glimpsed'"
                [class.resolved]="c.display === 'resolved'"
                [style.left.%]="(c.clue.position?.x ?? 0.5) * 100"
                [style.top.%]="(c.clue.position?.y ?? 0.5) * 100"
                [attr.aria-label]="c.display === 'glimpsed' ? (c.glimpsedText | t) : (c.clue.label | t)"
                [appTip]="clueTip(c.display, c.display === 'glimpsed' ? (c.glimpsedText | t) : (c.clue.label | t))"
                [attr.aria-disabled]="c.display === 'glimpsed' || c.display === 'resolved' ? 'true' : null"
                (click)="c.display === 'glimpsed' || c.display === 'resolved' ? null : selectedId.set(c.clue.id)"
              >
                {{ c.display === 'resolved' ? '✓' : '?' }}
              </button>
            }
          </app-asset-image>
          </div>
          <nav class="exits-row" [attr.aria-label]="'loc.exits' | ui">
            @for (e of view.exits; track e.exit.to) {
              <button type="button" class="btn exit exit-card" [class.unvisited]="!e.visited" [disabled]="!e.open || busy()" (click)="session.travel(e.exit.to)">
                <app-asset-image class="exit-thumb" [src]="exitImage(e.target.image)" />
                <span class="exit-body">
                  <span class="exit-name">{{ e.exit.label ? (e.exit.label | t) : (e.target.name | t) }}</span>
                  <span class="muted small">{{ 'common.min' | ui: { n: e.exit.costMinutes } }}</span>
                  @if (!e.open && e.lockedText) {
                    <span class="muted small">{{ e.lockedText | t }}</span>
                  }
                </span>
              </button>
            }
          </nav>
        </section>
        <aside class="play-side">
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
                        <span>{{ o.label | t }}</span>
                        @if (o.check; as ch) { <span class="muted small">{{ oddsText(ch) }}</span> }
                      </button>
                    }
                    @if (dlg.options.length === 0) {
                      <button type="button" class="btn opt" (click)="session.endDialogue()">{{ 'loc.continue' | ui }}</button>
                    }
                  </div>
                }
              }
              @case ('event') {
                @if (session.options({ event: pending.event }); as opts) {
                  <div class="panel focus">
                    <div class="row between"><strong>{{ 'loc.somethingHappens' | ui }}</strong><span class="muted small">{{ 'loc.event' | ui }}</span></div>
                    <p>{{ opts.text | t }}</p>
                    @for (o of opts.options; track o.option.id) {
                      <button type="button" class="btn opt" [disabled]="!o.available" (click)="session.choose({ event: pending.event }, o.option.id)">
                        <span>{{ o.option.label | t }} @if (o.option.hint) { <span class="muted small">· {{ o.option.hint | t }}</span> }</span>
                        <span class="muted small">{{ o.check ? oddsText(o.check) : ('loc.noRoll' | ui) }} · {{ 'common.min' | ui: { n: o.costMinutes } }}</span>
                      </button>
                    }
                  </div>
                }
              }
            }
          } @else {
            <div class="panel clue-pane">
              @if (selected(); as c) {
                <div class="clue-head">
                  <span class="clue-photo" aria-hidden="true" [style.background-image]="photoImage()" [style.background-position]="photoPosition(c.clue.position)"></span>
                  <div class="clue-note">
                    <strong class="clue-title">{{ c.clue.label | t }}</strong>
                    @if (c.clue.blocksProgress) { <span class="tag">{{ 'loc.blocks' | ui }}</span> }
                    @if (noteText(c); as text) { <p>{{ text | t }}</p> }
                  </div>
                </div>
                @if (rollsAhead()) { <span class="muted small clue-odds">{{ oddsHint() | ui }}</span> }
                @switch (c.clue.interaction.type) {
                  @case ('choice') {
                    @if (session.options({ clue: c.clue.id }); as opts) {
                      @for (o of opts.options; track o.option.id) {
                        <button type="button" class="btn opt" [disabled]="!o.available || busy()" (click)="session.choose({ clue: c.clue.id }, o.option.id)">
                          <span>
                            {{ o.option.label | t }}
                            @if (o.option.hint) { <span class="muted small">· {{ o.option.hint | t }}</span> }
                            @if (!o.available && o.unavailableText) { <span class="muted small">· {{ o.unavailableText | t }}</span> }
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
              } @else {
                <strong>{{ 'loc.selectedClue' | ui }}</strong>
                <p class="muted">{{ 'loc.clickHint' | ui }}</p>
              }
              @if (found().length > 0) {
                <div class="clue-board">
                  <span class="muted small">{{ 'loc.foundHere' | ui }}</span>
                  @for (f of found(); track f.clue.id) {
                    <span class="clue-pin" tabindex="0" role="img" [attr.aria-label]="f.clue.label | t" [appTip]="clueTip('resolved', (f.clue.label | t))" [style.background-image]="photoImage()" [style.background-position]="photoPosition(f.clue.position)"></span>
                  }
                </div>
              }
            </div>
          }
          @if (session.lastEvents().length > 0) {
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
  private readonly uiText = inject(UiTextService);
  /** The location image: paths in a scenario are relative to its folder. */
  protected readonly imageUrl = computed(() => assetUrl(this.content.scenarioDir(), this.session.view()?.location.image));
  /** The painting of the place an exit leads to, shown small on the exit. */
  protected exitImage(image: string | undefined): string | undefined {
    return assetUrl(this.content.scenarioDir(), image);
  }
  protected readonly selectedId = signal<string | undefined>(undefined);
  protected readonly selected = computed<ClueView | undefined>(() => {
    const id = this.selectedId();
    return this.session.view()?.clues.find((c) => c.clue.id === id && c.display === 'available');
  });
  /** The location painting as a CSS image: a clue's photograph is a crop of it around the mark. */
  protected readonly photoImage = computed(() => {
    const url = this.imageUrl();
    return url === undefined ? undefined : `url("${url}")`;
  });
  /** The clues of this place already resolved: pinned as small prints under the selected clue. */
  protected readonly found = computed(() => this.session.view()?.clues.filter((c) => c.display === 'resolved') ?? []);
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
      this.session.state()?.locationId;
      this.selectedId.set(undefined);
    });
  }

  /** Escape leaves the selected clue before it does anything else (the shell's step back comes after). */
  protected leaveClue(event: Event): void {
    if (event.defaultPrevented || this.selected() === undefined) return;
    event.preventDefault();
    this.selectedId.set(undefined);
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
  protected readonly oddsHint = computed(() => oddsHint(this.oddsMode()));

  /** The odds hint belongs only next to odds: the selected clue is a check, or a choice with a roll in it. */
  protected readonly rollsAhead = computed(() => {
    const c = this.selected();
    if (!c) return false;
    if (c.clue.interaction.type === 'check') return true;
    if (c.clue.interaction.type !== 'choice') return false;
    return this.session.options({ clue: c.clue.id })?.options.some((o) => o.check !== undefined) ?? false;
  });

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
    const s = this.session.scenario();
    if (!s) return '';
    const total = s.startsAt.hour * 60 + s.startsAt.minute + minute;
    return `${String(Math.floor((total % 1440) / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }
}
