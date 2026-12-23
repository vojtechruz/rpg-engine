import { Component, ElementRef, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { formatIssue, resolveText } from '@rpg-engine/content-schema';
import { AssetImage } from '../content/asset-image';
import { assetUrl, served } from '../content/assets';
import { ContentService, type CampaignChoice, type UniverseChoice } from '../content/content.service';
import { LanguageService } from '../content/language.service';
import { pickScene, scenePool, sceneUrl } from '../content/scenes';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import { UiTextService } from '../i18n/ui-text.service';
import { GameSessionService } from '../session/game-session.service';
import { PartyDraftService } from '../session/party-draft.service';
import { partyRules } from '../session/party-rules';
import { AUTOSAVE_ID, DEV_AUTOSAVE_ID, MANUAL_SLOTS, SaveService, type SaveRecord } from '../session/save.service';
import { ConfirmService } from '../confirm/confirm.service';
import { ScreenNav } from '../shell/screen-nav';
import { CardNav } from './card-nav';
import { SceneScreen } from './scene-screen';

/** What the title panel shows: the menu, the campaigns for a new game, or the saved games. */
type Panel = 'menu' | 'campaigns' | 'saves';

/**
 * The title screen of one universe (design bible 06, screen "Title"): one of the universe's
 * title paintings with its name as the wordmark and a row of cover cards along the bottom
 * (continue, new campaign, back to the game, saved games), each with a picture the content
 * already has. The campaigns and the saves replace it on the same stage, a heading and a row of
 * cover cards each; a campaign card leads to character creation, where its party is put together.
 */
@Component({
  selector: 'app-title-screen',
  imports: [TextPipe, UiPipe, SceneScreen, AssetImage, ScreenNav, CardNav],
  template: `
    @if (panel() === 'menu') {
      <app-screen-nav backLabel="title.changeWorld" backTo="/" [settings]="true" />
    } @else {
      <app-screen-nav backLabel="menu.backToMenu" [settings]="true" (back)="panel.set('menu')" />
    }
    <app-scene-screen [image]="sceneSrc()" [alt]="sceneAlt()" [stage]="true">
      @switch (panel()) {
        @case ('campaigns') {
          <header class="title-head">
            <h1 class="wordmark step">{{ 'title.campaignsTitle' | ui }}</h1>
            <p class="tagline">{{ 'title.campaignsHint' | ui }}</p>
          </header>
          <div class="menu-cards" appCardNav [cardNavFocus]="true">
            @for (c of campaigns(); track c.id; let i = $index) {
              <button type="button" class="cover-card selectable" [class.selected]="c.id === content.campaignId()" [disabled]="content.loading()" (click)="chooseCampaign(c.id)">
                <app-asset-image class="cover" [src]="coverOf(c, i)" [alt]="c.name | t" />
                <span class="cover-text">
                  <strong class="cover-name">{{ c.name | t }}</strong>
                  <span class="small">{{ c.summary | t }}</span>
                  <span class="muted small">{{ 'title.scenarioCount' | ui: { n: c.scenarioIds.length } }}</span>
                </span>
              </button>
            }
          </div>
        }
        @case ('saves') {
          <header class="title-head">
            <h1 class="wordmark step">{{ 'menu.savedGames' | ui }}</h1>
            <p class="tagline">{{ (session.running() ? 'menu.savesHintRunning' : 'menu.savesHintIdle') | ui }}</p>
          </header>
          <div class="menu-cards">
            @for (id of slots(); track id) {
              @if (saves.get(id); as record) {
                <div class="cover-card" [class.focus]="id === 'autosave'">
                  <app-asset-image class="cover" [src]="thumbOf(record)" alt="" />
                  <div class="cover-text">
                    <span class="cover-title"><strong class="cover-name">{{ record.label }}</strong> @if (record.summary.universeId !== universe()) { <span class="tag">{{ 'title.otherWorld' | ui }}</span> } @if (record.summary.dev) { <span class="tag" title="The developer console changed this game">DEV</span> }</span>
                    <span class="small">{{ describe(record) }}</span>
                    <span class="muted small">{{ partyLine(record) }} · {{ 'save.clues' | ui: { resolved: record.summary.cluesResolved, total: record.summary.cluesTotal } }} · {{ ago(record.savedAt) }}</span>
                    <div class="row gap wrap cover-actions">
                      <button type="button" class="btn primary" [disabled]="!content.ready()" (click)="load(record)">{{ 'menu.load' | ui }}</button>
                      @if (session.running() && !isAuto(id)) {
                        <button type="button" class="btn" (click)="save(id)">{{ 'title.overwrite' | ui }}</button>
                      }
                      <button type="button" class="btn danger subtle" (click)="remove(id)">{{ 'menu.delete' | ui }}</button>
                    </div>
                  </div>
                </div>
              } @else {
                <div class="cover-card empty">
                  <div class="cover"></div>
                  <div class="cover-text">
                    <span class="muted small">{{ id === 'autosave' ? ('menu.autosaveEmpty' | ui) : ('menu.slotEmpty' | ui: { n: id.slice(-1) }) }}</span>
                    @if (session.running() && !isAuto(id)) {
                      <div class="row gap cover-actions"><button type="button" class="btn" (click)="save(id)">{{ 'menu.save' | ui }}</button></div>
                    }
                  </div>
                </div>
              }
            }
          </div>
          <div class="row gap wrap stage-actions">
            <button type="button" class="btn small subtle" [disabled]="!session.running()" (click)="exportSave()">{{ 'menu.export' | ui }}</button>
            <button type="button" class="btn small subtle" [disabled]="!content.ready()" (click)="fileInput().nativeElement.click()">{{ 'menu.import' | ui }}</button>
            <input #file type="file" accept="application/json,.json" hidden (change)="importSave($event)" />
            @if (saves.error(); as e) { <span class="error small">{{ e }}</span> }
            @if (session.error(); as e) { <span class="error small">{{ e }}</span> }
          </div>
        }
        @default {
          <header class="title-head">
            <span class="muted eyebrow">{{ 'common.universe' | ui }}</span>
            <h1 class="wordmark">{{ world()?.name | t }}</h1>
            <div class="rule" aria-hidden="true"><span>{{ content.campaign()?.name | t }}</span></div>
            <p class="tagline">{{ world()?.description | t }}</p>
          </header>
          <nav class="menu-cards" appCardNav [cardNavFocus]="true">
            @if (autosave(); as auto) {
              <button class="cover-card selectable lead" type="button" (click)="load(auto)" [disabled]="!content.ready()">
                <app-asset-image class="cover" [src]="continueCover()" alt="" />
                <span class="cover-text">
                  <strong class="cover-name">{{ 'menu.continue' | ui }}</strong>
                  <span class="muted small">{{ describe(auto) }} · {{ ago(auto.savedAt) }}</span>
                </span>
              </button>
            }
            <button class="cover-card selectable" type="button" [class.lead]="!autosave()" (click)="panel.set('campaigns')" [disabled]="!content.ready()">
              <app-asset-image class="cover" [src]="menuScene('newCampaign', 0)" alt="" />
              <span class="cover-text">
                <strong class="cover-name">{{ 'menu.newCampaign' | ui }}</strong>
                <span class="muted small">{{ 'title.newCampaignHint' | ui: { n: campaigns().length } }}</span>
              </span>
            </button>
            @if (session.running()) {
              <button class="cover-card selectable" type="button" (click)="resume()">
                <app-asset-image class="cover" [src]="backCover()" alt="" />
                <span class="cover-text">
                  <strong class="cover-name">{{ 'menu.backToGame' | ui }}</strong>
                  <span class="muted small">{{ session.clockText() }}</span>
                </span>
              </button>
            }
            <button class="cover-card selectable" type="button" (click)="panel.set('saves')">
              <app-asset-image class="cover" [src]="menuScene('saves', 1)" alt="" />
              <span class="cover-text">
                <strong class="cover-name">{{ 'menu.savedGames' | ui }}</strong>
                <span class="muted small">{{ 'title.savesLine' | ui: { n: saves.saves().length } }}</span>
              </span>
            </button>
          </nav>
          @if (content.loading()) {
            <p class="muted small">{{ 'menu.loadingContent' | ui }}</p>
          }
          @if (content.issues().length > 0) {
            <ul class="issues">
              @for (issue of content.issues(); track $index) {
                <li [class.error]="issue.level === 'error'">{{ format(issue) }}</li>
              }
            </ul>
          }
          <span class="muted small title-foot">{{ 'menu.footer' | ui }}</span>
        }
      }
    </app-scene-screen>
  `,
})
export class TitleScreen {
  /** The universe id from the route (`/u/:universe`). */
  readonly universe = input.required<string>();

  protected readonly content = inject(ContentService);
  protected readonly session = inject(GameSessionService);
  protected readonly saves = inject(SaveService);
  private readonly draft = inject(PartyDraftService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly ui = inject(UiTextService);
  private readonly language = inject(LanguageService);
  protected readonly format = formatIssue;
  /** The developer autosave is listed only once it exists. */
  protected readonly slots = computed<readonly string[]>(() => [AUTOSAVE_ID, ...(this.saves.get(DEV_AUTOSAVE_ID) ? [DEV_AUTOSAVE_ID] : []), ...MANUAL_SLOTS]);
  protected readonly isAuto = (id: string): boolean => id === AUTOSAVE_ID || id === DEV_AUTOSAVE_ID;
  protected readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('file');
  protected readonly panel = signal<Panel>('menu');
  protected readonly world = computed(() => this.content.universes().find((u) => u.id === this.universe()));
  protected readonly campaigns = computed(() => this.content.campaignsOf(this.universe()));
  protected readonly scene = computed(() => {
    const w = this.world();
    return w ? pickScene(w.id, 'title', scenePool(w.scenes, 'title')) : undefined;
  });
  protected readonly sceneSrc = computed(() => {
    const w = this.world();
    const s = this.scene();
    return w && s ? sceneUrl(w.dir, s) : undefined;
  });
  protected readonly sceneAlt = computed(() => {
    const s = this.scene();
    return s ? resolveText(s.alt, this.language.current(), this.language.fallback()) : '';
  });
  /** The autosave, when it belongs to this universe; another world's autosave waits in the saves panel. */
  protected readonly autosave = computed(() => {
    const auto = this.saves.saves().find((s) => s.id === AUTOSAVE_ID);
    return auto && auto.summary.universeId === this.universe() ? auto : undefined;
  });
  /**
   * Continue shows the cover of the campaign the autosave plays, the only card that carries a
   * campaign's cover; New campaign and Saved games have the universe's own pictures.
   */
  protected readonly continueCover = computed(() => {
    const auto = this.autosave();
    if (!auto) return undefined;
    const list = this.campaigns();
    const i = list.findIndex((c) => c.scenarioIds.includes(auto.summary.scenarioId));
    return i >= 0 ? this.coverOf(list[i]!, i) : this.thumbOf(auto);
  });
  /** Back to the game: the current location's picture, else the running campaign's cover. */
  protected readonly backCover = computed(() => {
    const thumb = this.session.locationThumb();
    if (thumb) return served(thumb);
    const id = this.session.scenario()?.id;
    const list = this.campaigns();
    const i = id ? list.findIndex((c) => c.scenarioIds.includes(id)) : -1;
    return i >= 0 ? this.coverOf(list[i]!, i) : this.fallbackScene(this.world(), 2);
  });
  constructor() {
    // Another universe in the route: load it (through one of its campaigns) and start from the menu panel.
    effect(() => {
      const id = this.universe();
      untracked(() => {
        // Back from character creation (`?panel=campaigns`) returns to the campaign pick.
        this.panel.set(this.route.snapshot.queryParamMap.get('panel') === 'campaigns' ? 'campaigns' : 'menu');
        void this.enter(id);
      });
    });
  }

  /** Loads the universe; an id the content does not know goes back to the world picker. */
  private async enter(id: string): Promise<void> {
    const ok = await this.content.loadUniverse(id);
    if (!ok && this.universe() === id) await this.router.navigateByUrl('/');
  }

  /** A campaign card: load it when it is not the loaded one, then put its party together on the creation screen. */
  protected async chooseCampaign(id: string): Promise<void> {
    if (id !== this.content.campaignId()) await this.content.loadCampaign(id);
    const universe = this.content.universe();
    if (!universe) return;
    this.draft.begin(partyRules(universe, this.content.campaign(), this.content.scenario()));
    await this.router.navigateByUrl('/create');
  }

  /** The campaign's cover, else one of the universe's title paintings (not the one behind the panel). */
  protected coverOf(c: CampaignChoice, index: number): string | undefined {
    if (c.campaign?.cover) return assetUrl(c.dir, c.campaign.cover);
    return this.fallbackScene(this.world(), index);
  }

  /** The location the save was made in, else a title painting of the save's universe. */
  protected thumbOf(record: SaveRecord): string | undefined {
    return record.thumb !== undefined ? served(record.thumb) : this.fallbackScene(this.content.universes().find((u) => u.id === record.summary.universeId), 0);
  }

  /** A menu card's picture from `universe.yaml -> scenes`, else a title painting. */
  protected menuScene(card: 'newCampaign' | 'saves', fallback: number): string | undefined {
    const w = this.world();
    const scene = w?.scenes?.[card];
    return w && scene ? sceneUrl(w.dir, scene) : this.fallbackScene(w, fallback);
  }

  private fallbackScene(world: UniverseChoice | undefined, index: number): string | undefined {
    if (!world) return undefined;
    const pool = scenePool(world.scenes, 'title').filter((s) => s !== this.scene());
    const scene = pool[index % Math.max(pool.length, 1)] ?? scenePool(world.scenes, 'title')[0];
    return scene ? sceneUrl(world.dir, scene) : undefined;
  }

  /** Back to the running game; the menu may have loaded other content meanwhile, so load the game's scenario again. */
  protected async resume(): Promise<void> {
    const state = this.session.state();
    if (state && this.content.scenario()?.id !== state.scenarioId) await this.content.loadForSave(state.universeId, state.scenarioId);
    await this.router.navigateByUrl('/play');
  }

  protected async load(record: SaveRecord): Promise<void> {
    if (this.session.running() && !(await this.confirm.ask({ title: 'confirm.loadTitle', text: 'confirm.loadText', params: { name: record.label }, confirm: 'menu.load' }))) return;
    await this.content.loadForSave(record.summary.universeId, record.summary.scenarioId);
    if (this.session.load(record)) await this.router.navigateByUrl('/play');
  }

  protected async save(id: string): Promise<void> {
    const old = this.saves.get(id);
    if (old && !(await this.confirm.ask({ title: 'confirm.overwriteTitle', text: 'confirm.cannotUndo', params: { name: old.label }, confirm: 'confirm.overwrite', danger: true }))) return;
    await this.session.save(id, `Slot ${id.slice(-1)}`);
  }

  protected async remove(id: string): Promise<void> {
    const name = this.saves.get(id)?.label ?? id;
    if (!(await this.confirm.ask({ title: 'confirm.deleteTitle', text: 'confirm.cannotUndo', params: { name }, confirm: 'menu.delete', danger: true }))) return;
    await this.saves.delete(id);
  }

  protected exportSave(): void {
    const text = this.session.exportText();
    if (text === undefined) return;
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${this.session.scenario()?.id ?? 'save'}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  protected async importSave(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const text = await file.text();
    const ids = saveIds(text);
    if (ids) await this.content.loadForSave(ids.universeId, ids.scenarioId);
    else await this.content.loadDefault();
    if (this.session.importText(text)) await this.router.navigateByUrl('/play');
  }

  /** A localized text of a save summary in the content language. */
  private name(x: string | Record<string, string>): string {
    return resolveText(x, this.language.current(), this.language.fallback());
  }

  protected describe(record: SaveRecord): string {
    const s = record.summary;
    const clock = this.ui.t('save.clock', { day: s.day, time: `${String(s.hour).padStart(2, '0')}:${String(s.minute).padStart(2, '0')}` });
    const where =
      s.ending !== undefined ? this.ui.t('save.ended', { ending: s.ending }) : s.inCombat ? `${this.name(s.locationName)} · ${this.ui.t('save.inCombat')}` : this.name(s.locationName);
    const part = s.scenariosCompleted ? `${this.ui.t('save.part', { n: s.scenariosCompleted + 1 })} · ` : '';
    return `${part}${this.name(s.scenarioName)} · ${this.name(s.actName)} · ${where} · ${clock}`;
  }

  protected partyLine(record: SaveRecord): string {
    return record.summary.party
      .map((p) => `${this.name(p.name)} ${Object.values(p.resources).map((r) => `${r.current}/${r.max}`).join(' · ')}${p.down ? ` ${this.ui.t('save.down')}` : ''}`)
      .join(' · ');
  }

  protected ago(savedAt: number): string {
    const minutes = Math.round((Date.now() - savedAt) / 60000);
    if (minutes < 1) return this.ui.t('time.justNow');
    if (minutes < 60) return this.ui.t('time.minAgo', { n: minutes });
    if (minutes < 1440) return this.ui.t('time.hoursAgo', { n: Math.round(minutes / 60) });
    return new Date(savedAt).toLocaleDateString(this.ui.language());
  }

  protected universeAsset(path: string | undefined): string | undefined {
    return assetUrl(this.content.universeDir(), path);
  }

}

/** The universe and scenario an exported save names, before it is parsed in full. */
function saveIds(text: string): { universeId: string; scenarioId: string } | undefined {
  try {
    const raw: unknown = JSON.parse(text);
    if (raw && typeof raw === 'object' && 'universeId' in raw && 'scenarioId' in raw) {
      const { universeId, scenarioId } = raw as { universeId: unknown; scenarioId: unknown };
      if (typeof universeId === 'string' && typeof scenarioId === 'string') return { universeId, scenarioId };
    }
  } catch {
    // Not JSON: importText reports it.
  }
  return undefined;
}
