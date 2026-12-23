import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { resolveAsset, resolveText, type LocalizedAsset, type LocalizedText } from '@rpg-engine/content-schema';
import type { LogEntry } from '@rpg-engine/core';
import { served } from '../content/assets';
import { ContentService } from '../content/content.service';
import { LanguageService } from '../content/language.service';
import { SettingsService } from '../settings/settings.service';

/** One line for the narrator: the text, and the pre-generated audio when the content ships it (one path, or one per language). */
export interface NarrationLine {
  text: LocalizedText;
  audio?: LocalizedAsset;
}

/** The narrator's lines among a batch of log entries, in order: narration entries and act intros. */
export function narrationLines(entries: readonly LogEntry[]): NarrationLine[] {
  const lines: NarrationLine[] = [];
  for (const e of entries) {
    if (e.kind !== 'narration' && e.kind !== 'act') continue;
    if (e.text === undefined) continue;
    lines.push(e.audio !== undefined ? { text: e.text, audio: e.audio } : { text: e.text });
  }
  return lines;
}

/** A scenario's ending as the narrator needs it. */
export interface SpokenEnding {
  id: string;
  text: LocalizedText;
  narration?: LocalizedAsset | undefined;
}

/**
 * What the narrator reads after an action: the narration lines among its log entries and, when
 * the scenario ended in it, the ending's text last, with the ending's own recording when the
 * content ships one (without it the browser's speech synthesis reads the text).
 */
export function linesAfterAction(entries: readonly LogEntry[], endingId: string | undefined, endings: readonly SpokenEnding[]): NarrationLine[] {
  const lines = narrationLines(entries);
  if (endingId === undefined || !entries.some((e) => e.kind === 'ending')) return lines;
  const ending = endings.find((e) => e.id === endingId);
  if (ending) lines.push(ending.narration !== undefined ? { text: ending.text, audio: ending.narration } : { text: ending.text });
  return lines;
}

/**
 * Reads narration aloud. Audio files referenced by the content play first;
 * when a line has none (or the file is missing) the browser's speech
 * synthesis reads the text in the current language. Subtitles are the UI's
 * job: the narrator only exposes the line being read.
 */
@Injectable({ providedIn: 'root' })
export class NarratorService {
  private readonly settings = inject(SettingsService);
  private readonly language = inject(LanguageService);
  private readonly content = inject(ContentService);

  readonly supported = typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';
  readonly voices = signal<SpeechSynthesisVoice[]>([]);
  /** The line being read now, in the current language. */
  readonly current = signal<string | undefined>(undefined);
  readonly speaking = computed(() => this.current() !== undefined);
  readonly enabled = computed(() => this.settings.settings().narrator.audio);

  /**
   * What the narrator waits for before a batch of lines: the preloader holds the first line of a
   * game until its recording has come (design bible 10 "Loading and cache").
   */
  before: (() => Promise<void>) | undefined;

  private queue: NarrationLine[] = [];
  private busy = false;
  private audio: HTMLAudioElement | undefined;
  private generation = 0;

  constructor() {
    if (this.supported) {
      this.loadVoices();
      speechSynthesis.addEventListener?.('voiceschanged', () => this.loadVoices());
    }
    effect(() => {
      if (!this.enabled()) this.stop();
    });
  }

  /** Reads these lines, replacing whatever was still queued. */
  narrate(lines: readonly NarrationLine[]): void {
    this.stop();
    if (!this.enabled() || lines.length === 0) return;
    this.queue = [...lines];
    const generation = this.generation;
    if (!this.before) return void this.next();
    void this.before().then(() => {
      if (generation === this.generation) void this.next();
    });
  }

  /** Reads one plain sentence now (the settings screen's voice test). */
  say(text: string): void {
    this.narrate([{ text }]);
  }

  stop(): void {
    this.generation++;
    this.queue = [];
    this.busy = false;
    if (this.audio) {
      this.audio.pause();
      this.audio = undefined;
    }
    if (this.supported) speechSynthesis.cancel();
    this.current.set(undefined);
  }

  /** Voices that speak the given language, best candidates first. */
  voicesFor(lang: string): SpeechSynthesisVoice[] {
    const prefix = lang.toLowerCase();
    return this.voices()
      .filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(prefix))
      .sort((a, b) => Number(b.default) - Number(a.default) || Number(b.localService) - Number(a.localService));
  }

  /** The voice the narrator would use for a language: the chosen one, else the best match, else none. */
  voiceFor(lang: string): SpeechSynthesisVoice | undefined {
    const chosen = this.settings.settings().narrator.voices[lang];
    return (chosen !== undefined ? this.voices().find((v) => v.voiceURI === chosen) : undefined) ?? this.voicesFor(lang)[0];
  }

  private loadVoices(): void {
    this.voices.set(speechSynthesis.getVoices());
  }

  private async next(): Promise<void> {
    if (this.busy) return;
    const line = this.queue.shift();
    if (!line) {
      this.current.set(undefined);
      return;
    }
    this.busy = true;
    const generation = this.generation;
    const lang = this.language.current();
    const text = resolveText(line.text, lang, this.language.fallback());
    this.current.set(text);
    try {
      // Only a recording in the current language plays; otherwise speech synthesis reads the text in it.
      const file = resolveAsset(line.audio, lang);
      const played = file !== undefined && (await this.playFile(file, generation));
      if (!played && generation === this.generation) await this.speak(text, lang, generation);
    } finally {
      if (generation === this.generation) {
        this.busy = false;
        void this.next();
      }
    }
  }

  /** Plays a content audio file; false when it is missing or cannot play. */
  private playFile(path: string, generation: number): Promise<boolean> {
    const dir = this.content.scenarioDir();
    if (dir === undefined || typeof Audio === 'undefined') return Promise.resolve(false);
    return new Promise((resolve) => {
      const audio = new Audio(served(`content/${dir}/${path}`));
      audio.volume = this.settings.settings().narrator.volume;
      audio.playbackRate = this.settings.settings().narrator.rate;
      this.audio = audio;
      audio.onended = () => resolve(true);
      audio.onerror = () => resolve(false);
      audio.onpause = () => {
        if (generation !== this.generation) resolve(true);
      };
      audio.play().catch(() => resolve(false));
    });
  }

  private speak(text: string, lang: string, generation: number): Promise<void> {
    if (!this.supported || text.trim() === '') return Promise.resolve();
    return new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(text);
      const voice = this.voiceFor(lang);
      u.lang = voice?.lang ?? lang;
      if (voice) u.voice = voice;
      u.rate = this.settings.settings().narrator.rate;
      u.volume = this.settings.settings().narrator.volume;
      u.onend = () => resolve();
      u.onerror = () => resolve();
      if (generation !== this.generation) {
        resolve();
        return;
      }
      speechSynthesis.speak(u);
    });
  }
}
