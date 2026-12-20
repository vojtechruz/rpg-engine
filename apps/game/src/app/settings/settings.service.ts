import { DOCUMENT, Injectable, effect, inject, signal } from '@angular/core';
import { LanguageService } from '../content/language.service';

export interface NarratorSettings {
  /** Read narration lines aloud. Subtitles are always shown. */
  audio: boolean;
  /** Chosen speech-synthesis voice per language (`voiceURI`); a missing entry means automatic. */
  voices: Record<string, string>;
  /** Speech rate, 0.5–1.5. */
  rate: number;
  /** Volume, 0–1. */
  volume: number;
}

export interface Settings {
  version: 1;
  /** Content language; undefined keeps the universe default. */
  language?: string;
  /** Interface language; undefined follows the content language. */
  uiLanguage?: string;
  narrator: NarratorSettings;
  /** Interface size in percent of the root font size; undefined scales with the window (bible 05, UI scale). */
  uiScale?: number;
  /** Stop on each enemy's turn in a fight before it acts; off, enemies act at once. Missing means on. */
  enemyTurnPause?: boolean;
  /** Volume of sound effects, 0–1; zero is off. Missing means the default (design bible 11). */
  effectsVolume?: number;
}

/** The fixed interface sizes offered next to automatic. */
export const UI_SCALES = [100, 125, 150, 175] as const;

export const DEFAULT_SETTINGS: Settings = {
  version: 1,
  narrator: { audio: true, voices: {}, rate: 0.95, volume: 1 },
};

export const SETTINGS_KEY = 'rpg-engine.settings';

/**
 * Player preferences, kept in localStorage. Unlike saves they belong to the
 * browser, not to a game, so they survive a new campaign.
 */
@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly language = inject(LanguageService);
  private readonly document = inject(DOCUMENT);
  readonly settings = signal<Settings>(readSettings());

  constructor() {
    effect(() => {
      const s = this.settings();
      writeSettings(s);
      if (s.language !== undefined) this.language.current.set(s.language);
    });
    // A fixed size replaces the fluid root font size of styles.scss; automatic removes the override.
    effect(() => {
      const scale = this.settings().uiScale;
      this.document.documentElement.style.fontSize = scale === undefined ? '' : `${scale}%`;
    });
  }

  update(patch: Partial<Omit<Settings, 'version'>>): void {
    this.settings.update((s) => ({ ...s, ...patch }));
  }

  updateNarrator(patch: Partial<NarratorSettings>): void {
    this.settings.update((s) => ({ ...s, narrator: { ...s.narrator, ...patch } }));
  }

  setVoice(language: string, voiceURI: string | undefined): void {
    this.settings.update((s) => {
      const voices = { ...s.narrator.voices };
      if (voiceURI === undefined) delete voices[language];
      else voices[language] = voiceURI;
      return { ...s, narrator: { ...s.narrator, voices } };
    });
  }

  reset(): void {
    this.settings.set(structuredClone(DEFAULT_SETTINGS));
  }
}

function readSettings(): Settings {
  const defaults = structuredClone(DEFAULT_SETTINGS);
  if (typeof localStorage === 'undefined') return defaults;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw === null) return defaults;
    const parsed = JSON.parse(raw) as Partial<Settings> | null;
    if (!parsed || parsed.version !== 1) return defaults;
    const n = { ...defaults.narrator, ...(parsed.narrator ?? {}) };
    const settings: Settings = {
      version: 1,
      narrator: {
        audio: typeof n.audio === 'boolean' ? n.audio : defaults.narrator.audio,
        voices: n.voices && typeof n.voices === 'object' ? n.voices : {},
        rate: clamp(n.rate, 0.5, 1.5, defaults.narrator.rate),
        volume: clamp(n.volume, 0, 1, defaults.narrator.volume),
      },
    };
    if (typeof parsed.language === 'string') settings.language = parsed.language;
    if (typeof parsed.uiLanguage === 'string') settings.uiLanguage = parsed.uiLanguage;
    if ((UI_SCALES as readonly unknown[]).includes(parsed.uiScale)) settings.uiScale = parsed.uiScale;
    if (typeof parsed.enemyTurnPause === 'boolean') settings.enemyTurnPause = parsed.enemyTurnPause;
    if (typeof parsed.effectsVolume === 'number') settings.effectsVolume = clamp(parsed.effectsVolume, 0, 1, 0.8);
    return settings;
  } catch {
    return defaults;
  }
}

function writeSettings(s: Settings): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // Storage full or blocked: settings simply do not persist.
  }
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}
