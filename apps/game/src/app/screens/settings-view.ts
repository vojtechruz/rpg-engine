import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentService } from '../content/content.service';
import { LanguageService } from '../content/language.service';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import { UiTextService } from '../i18n/ui-text.service';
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
  imports: [RouterLink, TextPipe, UiPipe],
  template: `
    <main class="menu">
      <section class="menu-left">
        <span class="muted">{{ 'common.universe' | ui }}: {{ content.universe()?.name | t }}</span>
        <h1>{{ 'set.title' | ui }}<br /><small>{{ 'set.subtitle' | ui }}</small></h1>
        @if (session.running()) {
          <a routerLink="/play" class="btn big primary"><strong>{{ 'menu.backToGame' | ui }}</strong><span class="muted">{{ session.clockText() }}</span></a>
        }
        <a routerLink="/" class="btn big" [class.primary]="!session.running()"><strong>{{ 'menu.backToMenu' | ui }}</strong></a>
        <button type="button" class="btn" (click)="settings.reset()">{{ 'set.reset' | ui }}</button>
      </section>
      <section class="menu-right stack gap">
        <div class="panel">
          <div class="row between"><strong>{{ 'set.language' | ui }}</strong><span class="muted small">{{ 'set.languageHint' | ui }}</span></div>
          <label class="field">
            <span>{{ 'set.contentLanguage' | ui }}</span>
            <select [value]="language.current()" (change)="setLanguage($event)">
              @for (l of languages(); track l) {
                <option [value]="l">{{ l }}</option>
              }
            </select>
          </label>
          <label class="field">
            <span>{{ 'set.uiLanguage' | ui }}</span>
            <select [value]="s().uiLanguage ?? ''" (change)="setUiLanguage($event)">
              <option value="">{{ 'set.uiAuto' | ui }} · {{ ui.language() }}</option>
              @for (l of ui.available; track l) {
                <option [value]="l">{{ l }}</option>
              }
            </select>
          </label>
        </div>

        <div class="panel">
          <div class="row between">
            <strong>{{ 'set.narrator' | ui }}</strong>
            <span class="muted small">{{ content.universe()?.narrator?.name | t }} · {{ 'set.subtitles' | ui }}</span>
          </div>
          @if (content.universe()?.narrator?.voice; as v) { <p class="muted small">{{ 'set.intendedVoice' | ui: { v: v } }}</p> }
          <label class="field">
            <span>{{ 'set.readAloud' | ui }}</span>
            <input type="checkbox" [checked]="s().narrator.audio" (change)="settings.updateNarrator({ audio: checked($event) })" />
          </label>
          @if (!narrator.supported) {
            <p class="error small">{{ 'set.noSynthesis' | ui }}</p>
          } @else {
            <label class="field">
              <span>{{ 'set.voiceFor' | ui: { lang: language.current() } }}</span>
              <select [value]="s().narrator.voices[language.current()] ?? ''" (change)="setVoice($event)" [disabled]="!s().narrator.audio">
                <option value="">{{ 'set.automatic' | ui }}{{ autoVoice() ? ' · ' + autoVoice() : '' }}</option>
                @if (voicesForLanguage().length > 0) {
                  <optgroup [label]="'set.voicesFor' | ui: { lang: language.current() }">
                    @for (v of voicesForLanguage(); track v.voiceURI) {
                      <option [value]="v.voiceURI">{{ v.name }} ({{ v.lang }})</option>
                    }
                  </optgroup>
                }
                @if (otherVoices().length > 0) {
                  <optgroup [label]="'set.otherVoices' | ui">
                    @for (v of otherVoices(); track v.voiceURI) {
                      <option [value]="v.voiceURI">{{ v.name }} ({{ v.lang }})</option>
                    }
                  </optgroup>
                }
              </select>
            </label>
            @if (voicesForLanguage().length === 0) {
              <p class="muted small">{{ 'set.noVoice' | ui: { lang: language.current() } }}</p>
            }
            <label class="field">
              <span>{{ 'set.rate' | ui }} <span class="muted">{{ s().narrator.rate.toFixed(2) }}</span></span>
              <input type="range" min="0.5" max="1.5" step="0.05" [value]="s().narrator.rate" (input)="settings.updateNarrator({ rate: num($event) })" [disabled]="!s().narrator.audio" />
            </label>
            <label class="field">
              <span>{{ 'set.volume' | ui }} <span class="muted">{{ (s().narrator.volume * 100).toFixed(0) }}%</span></span>
              <input type="range" min="0" max="1" step="0.05" [value]="s().narrator.volume" (input)="settings.updateNarrator({ volume: num($event) })" [disabled]="!s().narrator.audio" />
            </label>
            <div class="row gap">
              <button type="button" class="btn" [disabled]="!s().narrator.audio" (click)="narrator.say(sample())">{{ 'set.tryVoice' | ui }}</button>
              <button type="button" class="btn subtle" [disabled]="!narrator.speaking()" (click)="narrator.stop()">{{ 'set.stop' | ui }}</button>
              @if (narrator.current(); as line) { <span class="small">“{{ line }}”</span> }
            </div>
          }
          <p class="muted small">{{ 'set.audioNote' | ui }}</p>
        </div>

        <div class="panel">
          <div class="row between"><strong>{{ 'set.saves' | ui }}</strong><span class="muted small">{{ 'set.savesHint' | ui }}</span></div>
          <p class="small">{{ 'set.savedCount' | ui: { n: saves.saves().length, names: saveNames() } }}</p>
          @if (!confirmDelete()) {
            <div class="row"><button type="button" class="btn subtle" [disabled]="saves.saves().length === 0" (click)="confirmDelete.set(true)">{{ 'set.deleteAll' | ui }}</button></div>
          } @else {
            <div class="row gap">
              <span class="small">{{ 'set.confirmDelete' | ui: { n: saves.saves().length } }}</span>
              <button type="button" class="btn danger" (click)="deleteAll()">{{ 'set.delete' | ui }}</button>
              <button type="button" class="btn subtle" (click)="confirmDelete.set(false)">{{ 'set.cancel' | ui }}</button>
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
  protected readonly ui = inject(UiTextService);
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
  protected readonly saveNames = computed(() => this.saves.saves().map((r) => r.label).join(', ') || this.ui.t('set.none'));

  constructor() {
    void this.content.loadDefault();
  }

  protected setLanguage(event: Event): void {
    this.settings.update({ language: (event.target as HTMLSelectElement).value });
  }

  protected setUiLanguage(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.settings.update({ uiLanguage: value === '' ? undefined : value });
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
