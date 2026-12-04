import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentService } from '../content/content.service';
import { LanguageService } from '../content/language.service';
import { TextPipe } from '../content/text.pipe';
import { NarratorService } from '../narrator/narrator.service';
import { GameSessionService } from '../session/game-session.service';
import { SaveService } from '../session/save.service';
import { SettingsService } from '../settings/settings.service';

const SAMPLE: Record<string, string> = {
  cs: 'Dům dýchá pomalu. Jako něco, co spí.',
  en: 'The house breathes slowly. Like something asleep.',
};

/** Player preferences: content language, narrator voice, saves kept in this browser. */
@Component({
  selector: 'app-settings-view',
  imports: [RouterLink, TextPipe],
  template: `
    <main class="menu">
      <section class="menu-left">
        <span class="muted">Universe: {{ content.universe()?.name | t }}</span>
        <h1>Settings<br /><small>stored in this browser</small></h1>
        @if (session.running()) {
          <a routerLink="/play" class="btn big primary"><strong>Back to the game</strong><span class="muted">{{ session.clockText() }}</span></a>
        }
        <a routerLink="/" class="btn big" [class.primary]="!session.running()"><strong>Back to the menu</strong></a>
        <button type="button" class="btn" (click)="settings.reset()">Reset to defaults</button>
      </section>
      <section class="menu-right stack gap">
        <div class="panel">
          <div class="row between"><strong>Language</strong><span class="muted small">content texts; the interface stays English for now</span></div>
          <label class="field">
            <span>Content language</span>
            <select [value]="language.current()" (change)="setLanguage($event)">
              @for (l of languages(); track l) {
                <option [value]="l">{{ l }}</option>
              }
            </select>
          </label>
        </div>

        <div class="panel">
          <div class="row between">
            <strong>Narrator</strong>
            <span class="muted small">{{ content.universe()?.narrator?.name | t }} · subtitles are always shown</span>
          </div>
          @if (content.universe()?.narrator?.voice; as v) { <p class="muted small">Intended voice: {{ v }}</p> }
          <label class="field">
            <span>Read narration aloud</span>
            <input type="checkbox" [checked]="s().narrator.audio" (change)="settings.updateNarrator({ audio: checked($event) })" />
          </label>
          @if (!narrator.supported) {
            <p class="error small">This browser has no speech synthesis; only audio files shipped with the content can play.</p>
          } @else {
            <label class="field">
              <span>Voice for {{ language.current() }}</span>
              <select [value]="s().narrator.voices[language.current()] ?? ''" (change)="setVoice($event)" [disabled]="!s().narrator.audio">
                <option value="">Automatic{{ autoVoice() ? ' · ' + autoVoice() : '' }}</option>
                @if (voicesForLanguage().length > 0) {
                  <optgroup [label]="'Voices for ' + language.current()">
                    @for (v of voicesForLanguage(); track v.voiceURI) {
                      <option [value]="v.voiceURI">{{ v.name }} ({{ v.lang }})</option>
                    }
                  </optgroup>
                }
                @if (otherVoices().length > 0) {
                  <optgroup label="Other voices">
                    @for (v of otherVoices(); track v.voiceURI) {
                      <option [value]="v.voiceURI">{{ v.name }} ({{ v.lang }})</option>
                    }
                  </optgroup>
                }
              </select>
            </label>
            @if (voicesForLanguage().length === 0) {
              <p class="muted small">
                No {{ language.current() }} voice is installed. Browsers use the system's voices: install the language's speech pack in the
                operating system (Windows: Settings → Time &amp; language → Speech) and reload.
              </p>
            }
            <label class="field">
              <span>Rate <span class="muted">{{ s().narrator.rate.toFixed(2) }}</span></span>
              <input type="range" min="0.5" max="1.5" step="0.05" [value]="s().narrator.rate" (input)="settings.updateNarrator({ rate: num($event) })" [disabled]="!s().narrator.audio" />
            </label>
            <label class="field">
              <span>Volume <span class="muted">{{ (s().narrator.volume * 100).toFixed(0) }}%</span></span>
              <input type="range" min="0" max="1" step="0.05" [value]="s().narrator.volume" (input)="settings.updateNarrator({ volume: num($event) })" [disabled]="!s().narrator.audio" />
            </label>
            <div class="row gap">
              <button type="button" class="btn" [disabled]="!s().narrator.audio" (click)="narrator.say(sample())">Try the voice</button>
              <button type="button" class="btn subtle" [disabled]="!narrator.speaking()" (click)="narrator.stop()">Stop</button>
              @if (narrator.current(); as line) { <span class="small">“{{ line }}”</span> }
            </div>
          }
          <p class="muted small">
            Lines with an audio file in the content play that file; the rest is read by the browser's speech synthesis. A pre-generated
            narrator voice per universe comes with the content tools.
          </p>
        </div>

        <div class="panel">
          <div class="row between"><strong>Saves</strong><span class="muted small">IndexedDB in this browser · autosave after every action</span></div>
          <p class="small">{{ saves.saves().length }} saved game(s): {{ saveNames() }}</p>
          @if (!confirmDelete()) {
            <div class="row"><button type="button" class="btn subtle" [disabled]="saves.saves().length === 0" (click)="confirmDelete.set(true)">Delete all saves</button></div>
          } @else {
            <div class="row gap">
              <span class="small">Delete all {{ saves.saves().length }} saves? This cannot be undone.</span>
              <button type="button" class="btn" (click)="deleteAll()">Delete</button>
              <button type="button" class="btn subtle" (click)="confirmDelete.set(false)">Cancel</button>
            </div>
          }
        </div>
      </section>
    </main>
  `,
})
export class SettingsView {
  protected readonly content = inject(ContentService);
  protected readonly language = inject(LanguageService);
  protected readonly settings = inject(SettingsService);
  protected readonly narrator = inject(NarratorService);
  protected readonly session = inject(GameSessionService);
  protected readonly saves = inject(SaveService);
  protected readonly s = this.settings.settings;
  protected readonly confirmDelete = signal(false);
  protected readonly languages = computed(() => this.content.universe()?.languages ?? [this.language.current()]);
  protected readonly voicesForLanguage = computed(() => this.narrator.voicesFor(this.language.current()));
  protected readonly otherVoices = computed(() => {
    const mine = new Set(this.voicesForLanguage().map((v) => v.voiceURI));
    return this.narrator.voices().filter((v) => !mine.has(v.voiceURI));
  });
  protected readonly autoVoice = computed(() => this.narrator.voicesFor(this.language.current())[0]?.name);
  protected readonly sample = computed(() => SAMPLE[this.language.current()] ?? SAMPLE['en'] ?? '');
  protected readonly saveNames = computed(() => this.saves.saves().map((r) => r.label).join(', ') || 'none');

  constructor() {
    void this.content.loadDefault();
  }

  protected setLanguage(event: Event): void {
    this.settings.update({ language: (event.target as HTMLSelectElement).value });
  }

  protected setVoice(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.settings.setVoice(this.language.current(), value === '' ? undefined : value);
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  protected num(event: Event): number {
    return Number((event.target as HTMLInputElement).value);
  }

  protected async deleteAll(): Promise<void> {
    for (const r of this.saves.saves()) await this.saves.delete(r.id);
    this.confirmDelete.set(false);
  }
}
