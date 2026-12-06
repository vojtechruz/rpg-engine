import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { formatIssue } from '@rpg-engine/content-schema';
import { ContentService } from '../content/content.service';
import { TextPipe } from '../content/text.pipe';
import { GameSessionService } from '../session/game-session.service';
import { PartyDraftService } from '../session/party-draft.service';
import { AUTOSAVE_ID, MANUAL_SLOTS, SaveService, type SaveRecord } from '../session/save.service';

@Component({
  selector: 'app-main-menu',
  imports: [TextPipe, RouterLink],
  template: `
    <main class="menu">
      <section class="menu-left">
        <span class="muted">Universe: {{ content.universe()?.name | t }}</span>
        <h1>RPG Engine<br /><small>working title</small></h1>
        @if (content.campaigns().length > 1) {
          <label class="field">
            <span class="muted small">Campaign</span>
            <select (change)="pickCampaign($event)" [disabled]="content.loading()">
              @for (c of content.campaigns(); track c.id) {
                <option [value]="c.id" [selected]="c.id === content.campaignId()">{{ c.name | t }}</option>
              }
            </select>
          </label>
        }
        @if (autosave(); as auto) {
          <button class="btn primary big" type="button" (click)="load(auto)" [disabled]="!content.ready()">
            <strong>Continue</strong>
            <span class="muted">{{ describe(auto) }} · {{ ago(auto.savedAt) }}</span>
          </button>
        }
        <button class="btn big" type="button" [class.primary]="!autosave()" (click)="newGame()" [disabled]="!canStart()">
          <strong>New campaign</strong>
          <span class="muted">{{ content.campaign()?.name ?? content.scenario()?.name | t }} · party of {{ selected().length }}</span>
        </button>
        @if (session.running()) {
          <button class="btn big" type="button" (click)="resume()"><strong>Back to the game</strong><span class="muted">{{ session.clockText() }}</span></button>
        }
        <a routerLink="/settings" class="btn big"><strong>Settings</strong><span class="muted">language · narrator voice</span></a>
        <span class="muted small">v0.1 · saves are stored in this browser (IndexedDB) · autosave after every action</span>
      </section>
      <section class="menu-right stack gap">
        <div class="panel">
          <div class="row between">
            <strong>Saved games</strong>
            <span class="muted small">
              @if (session.running()) { save the running game into a slot, or load another }
              @else { load a game, or start a new one on the left }
            </span>
          </div>
          @for (id of slots; track id) {
            @if (saves.get(id); as record) {
              <div class="row gap slot" [class.focus]="id === 'autosave'">
                <div class="thumb"></div>
                <div class="stack grow small">
                  <strong>{{ record.label }}</strong>
                  <span>{{ describe(record) }}</span>
                  <span class="muted">{{ partyLine(record) }} · {{ record.summary.cluesResolved }}/{{ record.summary.cluesTotal }} clues · {{ ago(record.savedAt) }}</span>
                </div>
                @if (session.running() && id !== 'autosave') {
                  <button type="button" class="btn" (click)="save(id)">Save</button>
                }
                <button type="button" class="btn" [disabled]="!content.ready()" (click)="load(record)">Load</button>
                <button type="button" class="btn subtle" (click)="remove(id)">Delete</button>
              </div>
            } @else {
              <div class="row gap slot empty">
                <div class="thumb"></div>
                <span class="muted small grow">{{ id === 'autosave' ? 'Autosave · empty' : 'Slot ' + id.slice(-1) + ' · empty' }}</span>
                @if (session.running() && id !== 'autosave') {
                  <button type="button" class="btn" (click)="save(id)">Save</button>
                }
              </div>
            }
          }
          <div class="row gap">
            <button type="button" class="btn small subtle" [disabled]="!session.running()" (click)="exportSave()">Export save file</button>
            <button type="button" class="btn small subtle" [disabled]="!content.ready()" (click)="fileInput().nativeElement.click()">Import save file</button>
            <input #file type="file" accept="application/json,.json" hidden (change)="importSave($event)" />
            @if (saves.error(); as e) { <span class="error small">{{ e }}</span> }
            @if (session.error(); as e) { <span class="error small">{{ e }}</span> }
          </div>
        </div>
        <div class="panel">
          <div class="row between">
            <strong>Party for a new campaign</strong>
            <span class="muted small">pick {{ partySize().min }}–{{ partySize().max }} archetypes · the first one is the main character · names, points and kits come next</span>
          </div>
          <div class="cards">
            @for (a of content.universe()?.archetypes ?? []; track a.id) {
              <button type="button" class="card selectable" [class.selected]="selected().includes(a.id)" (click)="toggle(a.id)">
                <div class="portrait"></div>
                <strong>{{ a.name | t }} @if (selected()[0] === a.id) { <span class="tag">main</span> }</strong>
                <span class="small">{{ a.description | t }}</span>
                <span class="muted small">{{ skillSummary(a.skills) }}</span>
              </button>
            }
          </div>
        </div>
        <div class="panel">
          <strong>Content</strong>
          @if (content.loading()) {
            <p>Loading content…</p>
          } @else if (content.ready()) {
            <p>
              Universe <strong>{{ content.universe()?.name | t }}</strong>, scenario <strong>{{ content.scenario()?.name | t }}</strong>:
              {{ content.scenario()?.locations?.length }} locations, {{ content.scenario()?.acts?.length }} acts.
            </p>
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

  protected describe(record: SaveRecord): string {
    const s = record.summary;
    const name = (x: string | Record<string, string>) => (typeof x === 'string' ? x : (x['en'] ?? Object.values(x)[0] ?? ''));
    const clock = `Day ${s.day}, ${String(s.hour).padStart(2, '0')}:${String(s.minute).padStart(2, '0')}`;
    const where = s.ending !== undefined ? `ended: ${s.ending}` : s.inCombat ? `${name(s.locationName)} · in combat` : name(s.locationName);
    const part = s.scenariosCompleted ? `part ${s.scenariosCompleted + 1} · ` : '';
    return `${part}${name(s.scenarioName)} · ${name(s.actName)} · ${where} · ${clock}`;
  }

  protected partyLine(record: SaveRecord): string {
    const name = (x: string | Record<string, string>) => (typeof x === 'string' ? x : (x['en'] ?? Object.values(x)[0] ?? ''));
    return record.summary.party
      .map((p) => `${name(p.name)} ${Object.values(p.resources).map((r) => `${r.current}/${r.max}`).join(' · ')}${p.down ? ' (down)' : ''}`)
      .join(' · ');
  }

  protected ago(savedAt: number): string {
    const minutes = Math.round((Date.now() - savedAt) / 60000);
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes} min ago`;
    if (minutes < 1440) return `${Math.round(minutes / 60)} h ago`;
    return new Date(savedAt).toLocaleDateString();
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
