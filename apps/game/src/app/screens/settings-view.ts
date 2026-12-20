import { ConfirmService } from '../confirm/confirm.service';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { resolveText } from '@rpg-engine/content-schema';
import { ContentService } from '../content/content.service';
import { LanguageService } from '../content/language.service';
import { gameSceneUrl, pickScene, scenePool, sceneUrl } from '../content/scenes';
import { TextPipe } from '../content/text.pipe';
import { UiPipe } from '../i18n/ui.pipe';
import { UiTextService } from '../i18n/ui-text.service';
import { NarratorService } from '../narrator/narrator.service';
import { GameSessionService } from '../session/game-session.service';
import { SaveService } from '../session/save.service';
import { SettingsService, UI_SCALES } from '../settings/settings.service';
import { SfxService } from '../sfx/sfx.service';
import { ThemeService } from '../theme/theme.service';
import { ScreenNav } from '../shell/screen-nav';
import { SceneScreen } from './scene-screen';

const SAMPLE: Record<string, string> = {
  cs: 'Dům dýchá pomalu. Jako něco, co spí.',
  en: 'The house breathes slowly. Like something asleep.',
};

/**
 * Player preferences: content language, narrator voice, saves kept in this browser. Stands on
 * one of the loaded universe's settings paintings (design bible 06, screen "Settings"). Opened
 * from the world picker (`?from=worlds`) it is universe-neutral like the picker: the neutral
 * palette, the game's picker painting, and Back leads to the picker.
 */
@Component({
  selector: 'app-settings-view',
  imports: [TextPipe, UiPipe, SceneScreen, ScreenNav],
  template: `
    @if (fromWorlds) {
      <app-screen-nav backLabel="title.changeWorld" backTo="/" />
    } @else {
      <app-screen-nav backLabel="nav.back" backTo="/menu" [history]="true" />
    }
    <app-scene-screen [image]="sceneSrc()" [alt]="sceneAlt()" [wide]="true">
      <header class="title-head">
        <h1 class="wordmark">{{ 'set.title' | ui }}</h1>
        <div class="rule" aria-hidden="true"><span>{{ 'set.subtitle' | ui }}</span></div>
      </header>
      <div class="row gap wrap">
        <button type="button" class="btn subtle" (click)="settings.reset()">{{ 'set.reset' | ui }}</button>
      </div>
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
          <div class="row between"><strong>{{ 'set.display' | ui }}</strong><span class="muted small">{{ 'set.displayHint' | ui }}</span></div>
          <label class="field">
            <span>{{ 'set.uiScale' | ui }}</span>
            <select [value]="s().uiScale ?? ''" (change)="setUiScale($event)">
              <option value="">{{ 'set.uiScaleAuto' | ui }}</option>
              @for (p of uiScales; track p) {
                <option [value]="p">{{ p }} %</option>
              }
            </select>
          </label>
        </div>

        <div class="panel">
          <div class="row between"><strong>{{ 'set.combat' | ui }}</strong><span class="muted small">{{ 'set.combatHint' | ui }}</span></div>
          <label class="field">
            <span>{{ 'set.enemyTurnPause' | ui }}</span>
            <input type="checkbox" [checked]="s().enemyTurnPause !== false" (change)="settings.update({ enemyTurnPause: checked($event) })" />
          </label>
        </div>

        <div class="panel">
          <div class="row between">
            <strong>{{ 'set.narrator' | ui }}</strong>
            <span class="muted small">@if (!fromWorlds) {{{ content.universe()?.narrator?.name | t }} · }{{ 'set.subtitles' | ui }}</span>
          </div>
          @if (!fromWorlds && content.universe()?.narrator?.voice; as v) { <p class="muted small">{{ 'set.intendedVoice' | ui: { v: v } }}</p> }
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
          <div class="row between"><strong>{{ 'set.effects' | ui }}</strong><span class="muted small">{{ 'set.effectsHint' | ui }}</span></div>
          <label class="field">
            <span>{{ 'set.volume' | ui }} <span class="muted">{{ (sfx.volume() * 100).toFixed(0) }}%</span></span>
            <input type="range" min="0" max="1" step="0.05" [value]="sfx.volume()" (input)="settings.update({ effectsVolume: num($event) })" />
          </label>
          <div class="row"><button type="button" class="btn" [disabled]="sfx.volume() <= 0" (click)="sfx.play(['blunt-hit'])">{{ 'set.tryEffect' | ui }}</button></div>
        </div>

        <div class="panel">
          <div class="row between"><strong>{{ 'set.saves' | ui }}</strong><span class="muted small">{{ 'set.savesHint' | ui }}</span></div>
          <p class="small">{{ 'set.savedCount' | ui: { n: saves.saves().length, names: saveNames() } }}</p>
          <div class="row"><button type="button" class="btn subtle" [disabled]="saves.saves().length === 0" (click)="deleteAll()">{{ 'set.deleteAll' | ui }}</button></div>
        </div>
    </app-scene-screen>
  `,
})
export class SettingsView {
  protected readonly content = inject(ContentService);
  protected readonly language = inject(LanguageService);
  protected readonly settings = inject(SettingsService);
  protected readonly narrator = inject(NarratorService);
  protected readonly sfx = inject(SfxService);
  protected readonly session = inject(GameSessionService);
  protected readonly saves = inject(SaveService);
  protected readonly ui = inject(UiTextService);
  protected readonly s = this.settings.settings;
  /** Opened from the world picker: universe-neutral (see the class comment). */
  protected readonly fromWorlds = inject(ActivatedRoute).snapshot.queryParamMap.get('from') === 'worlds';
  private readonly confirm = inject(ConfirmService);
  protected readonly languages = computed(() => this.content.universe()?.languages ?? [this.language.current()]);
  protected readonly voicesForLanguage = computed(() => this.narrator.voicesFor(this.language.current()));
  protected readonly otherVoices = computed(() => {
    const mine = new Set(this.voicesForLanguage().map((v) => v.voiceURI));
    return this.narrator.voices().filter((v) => !mine.has(v.voiceURI));
  });
  protected readonly autoVoice = computed(() => this.narrator.voicesFor(this.language.current())[0]?.name);
  protected readonly sample = computed(() => SAMPLE[this.language.current()] ?? SAMPLE['en'] ?? '');
  protected readonly saveNames = computed(() => this.saves.saves().map((r) => r.label).join(', ') || this.ui.t('set.none'));
  /** One of the universe's settings paintings (its title pool when it has none), kept for this opening. */
  protected readonly scene = computed(() => {
    if (this.fromWorlds) return pickScene('game', 'picker', this.content.gameScenes()?.picker ?? []);
    const w = this.content.universeChoice();
    return w ? pickScene(w.id, 'settings', scenePool(w.scenes, 'settings')) : undefined;
  });
  protected readonly sceneSrc = computed(() => {
    const s = this.scene();
    if (this.fromWorlds) return s ? gameSceneUrl(s) : undefined;
    const w = this.content.universeChoice();
    return w && s ? sceneUrl(w.dir, s) : undefined;
  });
  protected readonly sceneAlt = computed(() => {
    const s = this.scene();
    return s ? resolveText(s.alt, this.language.current(), this.language.fallback()) : '';
  });

  constructor() {
    if (this.fromWorlds) {
      const theme = inject(ThemeService);
      theme.neutral.set(true);
      inject(DestroyRef).onDestroy(() => theme.neutral.set(false));
    }
    void this.content.loadDefault();
  }

  protected setLanguage(event: Event): void {
    this.settings.update({ language: (event.target as HTMLSelectElement).value });
  }

  protected setUiLanguage(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.settings.update({ uiLanguage: value === '' ? undefined : value });
  }

  protected readonly uiScales = UI_SCALES;

  protected setUiScale(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.settings.update({ uiScale: value === '' ? undefined : Number(value) });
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
    const n = this.saves.saves().length;
    if (n === 0 || !(await this.confirm.ask({ title: 'set.confirmDeleteTitle', text: 'confirm.cannotUndoAll', params: { n }, confirm: 'set.delete', danger: true }))) return;
    for (const r of this.saves.saves()) await this.saves.delete(r.id);
  }
}
