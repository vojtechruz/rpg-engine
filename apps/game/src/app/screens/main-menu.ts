import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { formatIssue, resolveText } from '@rpg-engine/content-schema';
import { ContentService } from '../content/content.service';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import { UiTextService } from '../i18n/ui-text.service';
import { LanguageService } from '../content/language.service';
import { GameSessionService } from '../session/game-session.service';
import { PartyDraftService } from '../session/party-draft.service';
import { AUTOSAVE_ID, MANUAL_SLOTS, SaveService, type SaveRecord } from '../session/save.service';

@Component({
  selector: 'app-main-menu',
  imports: [TextPipe, UiPipe, RouterLink],
  template: `
    <main class="menu">
      <section class="menu-left">
        <span class="muted">{{ 'common.universe' | ui }}: {{ content.universe()?.name | t }}</span>
        <h1>{{ 'app.title' | ui }}<br /><small>{{ 'app.subtitle' | ui }}</small></h1>
        @if (content.campaigns().length > 1) {
          <label class="field">
            <span class="muted small">{{ 'menu.campaign' | ui }}</span>
            <select (change)="pickCampaign($event)" [disabled]="content.loading()">
              @for (c of content.campaigns(); track c.id) {
                <option [value]="c.id" [selected]="c.id === content.campaignId()">{{ c.name | t }}</option>
              }
            </select>
          </label>
        }
        @if (autosave(); as auto) {
          <button class="btn primary big" type="button" (click)="load(auto)" [disabled]="!content.ready()">
            <strong>{{ 'menu.continue' | ui }}</strong>
            <span class="muted">{{ describe(auto) }} · {{ ago(auto.savedAt) }}</span>
          </button>
        }
        <button class="btn big" type="button" [class.primary]="!autosave()" (click)="newGame()" [disabled]="!canStart()">
          <strong>{{ 'menu.newCampaign' | ui }}</strong>
          <span class="muted">{{ content.campaign()?.name ?? content.scenario()?.name | t }} · {{ 'menu.partyOf' | ui: { n: selected().length } }}</span>
        </button>
        @if (session.running()) {
          <button class="btn big" type="button" (click)="resume()"><strong>{{ 'menu.backToGame' | ui }}</strong><span class="muted">{{ session.clockText() }}</span></button>
        }
        <a routerLink="/settings" class="btn big"><strong>{{ 'menu.settings' | ui }}</strong><span class="muted">{{ 'menu.settingsHint' | ui }}</span></a>
        <span class="muted small">{{ 'menu.footer' | ui }}</span>
      </section>
      <section class="menu-right stack gap">
        <div class="panel">
          <div class="row between">
            <strong>{{ 'menu.savedGames' | ui }}</strong>
            <span class="muted small">{{ (session.running() ? 'menu.savesHintRunning' : 'menu.savesHintIdle') | ui }}</span>
          </div>
          @for (id of slots; track id) {
            @if (saves.get(id); as record) {
              <div class="row gap slot" [class.focus]="id === 'autosave'">
                <div class="thumb"></div>
                <div class="stack grow small">
                  <strong>{{ record.label }}</strong>
                  <span>{{ describe(record) }}</span>
                  <span class="muted">{{ partyLine(record) }} · {{ 'save.clues' | ui: { resolved: record.summary.cluesResolved, total: record.summary.cluesTotal } }} · {{ ago(record.savedAt) }}</span>
                </div>
                @if (session.running() && id !== 'autosave') {
                  <button type="button" class="btn" (click)="save(id)">{{ 'menu.save' | ui }}</button>
                }
                <button type="button" class="btn" [disabled]="!content.ready()" (click)="load(record)">{{ 'menu.load' | ui }}</button>
                <button type="button" class="btn subtle" (click)="remove(id)">{{ 'menu.delete' | ui }}</button>
              </div>
            } @else {
              <div class="row gap slot empty">
                <div class="thumb"></div>
                <span class="muted small grow">{{ id === 'autosave' ? ('menu.autosaveEmpty' | ui) : ('menu.slotEmpty' | ui: { n: id.slice(-1) }) }}</span>
                @if (session.running() && id !== 'autosave') {
                  <button type="button" class="btn" (click)="save(id)">{{ 'menu.save' | ui }}</button>
                }
              </div>
            }
          }
          <div class="row gap">
            <button type="button" class="btn small subtle" [disabled]="!session.running()" (click)="exportSave()">{{ 'menu.export' | ui }}</button>
            <button type="button" class="btn small subtle" [disabled]="!content.ready()" (click)="fileInput().nativeElement.click()">{{ 'menu.import' | ui }}</button>
            <input #file type="file" accept="application/json,.json" hidden (change)="importSave($event)" />
            @if (saves.error(); as e) { <span class="error small">{{ e }}</span> }
            @if (session.error(); as e) { <span class="error small">{{ e }}</span> }
          </div>
        </div>
        <div class="panel">
          <div class="row between">
            <strong>{{ 'menu.partyTitle' | ui }}</strong>
            <span class="muted small">{{ 'menu.partyHint' | ui: { min: partySize().min, max: partySize().max } }}</span>
          </div>
          <div class="cards">
            @for (a of content.universe()?.archetypes ?? []; track a.id) {
              <button type="button" class="card selectable" [class.selected]="selected().includes(a.id)" (click)="toggle(a.id)">
                <div class="portrait"></div>
                <strong>{{ a.name | t }} @if (selected()[0] === a.id) { <span class="tag">{{ 'common.main' | ui }}</span> }</strong>
                <span class="small">{{ a.description | t }}</span>
                <span class="muted small">{{ skillSummary(a.skills) }}</span>
              </button>
            }
          </div>
        </div>
        <div class="panel">
          <strong>{{ 'menu.content' | ui }}</strong>
          @if (content.loading()) {
            <p>{{ 'menu.loadingContent' | ui }}</p>
          } @else if (content.ready()) {
            <p>{{ 'menu.contentLine' | ui: { universe: content.universe()?.name | t, scenario: content.scenario()?.name | t, locations: content.scenario()?.locations?.length, acts: content.scenario()?.acts?.length } }}</p>
            <p class="muted">{{ content.scenario()?.summary | t }}</p>
          }
          @if (content.issues().length > 0) {
            <ul class="issues">
              @for (issue of content.issues(); track $index) {
                <li [class.error]="issue.level === 'error'">{{ format(issue) }}</li>
              }
            </ul>
          }
        </div>
      </section>
    </main>
  `,
})
export class MainMenu {
  protected readonly content = inject(ContentService);
  protected readonly session = inject(GameSessionService);
  protected readonly saves = inject(SaveService);
  private readonly draft = inject(PartyDraftService);
  private readonly router = inject(Router);
  private readonly ui = inject(UiTextService);
  private readonly language = inject(LanguageService);
  protected readonly format = formatIssue;
  protected readonly slots: readonly string[] = [AUTOSAVE_ID, ...MANUAL_SLOTS];
  protected readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('file');
  protected readonly selected = signal<string[]>(['investigator', 'fighter']);
  protected readonly partySize = computed(() => this.content.scenario()?.partySize ?? { min: 1, max: 4 });
  protected readonly autosave = computed(() => this.saves.saves().find((s) => s.id === AUTOSAVE_ID));
  protected readonly canStart = computed(() => {
    const n = this.validSelection().length;
    return this.content.ready() && n >= this.partySize().min && n <= this.partySize().max;
  });

  constructor() {
    void this.content.loadDefault();
    // A new universe brings its own archetypes: when none of the picked ones exist in it, start from its first two.
    effect(() => {
      const ids = (this.content.universe()?.archetypes ?? []).map((a) => a.id);
      if (ids.length > 0 && !this.selected().some((id) => ids.includes(id))) this.selected.set(ids.slice(0, 2));
    });
  }

  protected pickCampaign(event: Event): void {
    void this.content.loadCampaign((event.target as HTMLSelectElement).value);
  }

  protected toggle(id: string): void {
    this.selected.update((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  /** Hands the picked archetypes to the character creation screen, which starts the game. */
  protected async newGame(): Promise<void> {
    this.draft.begin(this.validSelection());
    await this.router.navigateByUrl('/create');
  }

  protected async resume(): Promise<void> {
    await this.router.navigateByUrl('/play');
  }

  protected async load(record: SaveRecord): Promise<void> {
    await this.content.loadForSave(record.summary.universeId, record.summary.scenarioId);
    if (this.session.load(record)) await this.router.navigateByUrl('/play');
  }

  protected async save(id: string): Promise<void> {
    await this.session.save(id, `Slot ${id.slice(-1)}`);
  }

  protected async remove(id: string): Promise<void> {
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

  protected skillSummary(skills: Record<string, number>): string {
    return Object.entries(skills)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k, v]) => `${k} ${v}`)
      .join(' · ');
  }

  private validSelection(): string[] {
    const archetypes = this.content.universe()?.archetypes ?? [];
    return this.selected().filter((id) => archetypes.some((a) => a.id === id));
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
