import { Injectable, computed, effect, inject, untracked } from '@angular/core';
import { SOUND_GROUPS } from '@rpg-engine/content-schema';
import { served } from '../content/assets';
import { ContentService } from '../content/content.service';
import { GameSessionService } from '../session/game-session.service';
import { SettingsService } from '../settings/settings.service';
import { combatBeat } from './combat-beat';
import { worldSounds } from './world-beat';

/** The volume of sound effects when the player has not set one (design bible 11, channels). */
export const DEFAULT_EFFECTS_VOLUME = 0.8;
/** The pause between two sounds of one action, so a shot and the fall after it are heard apart. */
export const SOUND_GAP_MS = 300;

/**
 * The engine's shared sounds, by key: files under `sfx/`. Every family of attacks has a hit and
 * a miss in two takes, so the same blow twice in a row does not sound stamped out. A universe
 * replaces a key with its own files (`universe.yaml -> sounds`).
 */
export const SHARED_SOUNDS: Record<string, string[]> = {
  ...Object.fromEntries(
    SOUND_GROUPS.flatMap((g) => [
      [`${g}-hit`, [`${g}-hit-1.mp3`, `${g}-hit-2.mp3`]],
      [`${g}-miss`, [`${g}-miss-1.mp3`, `${g}-miss-2.mp3`]],
    ]),
  ),
  fall: ['fall-1.mp3'],
  'fall-machine': ['fall-machine-1.mp3'],
  reload: ['reload-1.mp3'],
  // Outside a fight, and quieter than it: the files themselves are levelled lower.
  steps: ['steps-1.mp3', 'steps-2.mp3'],
  coins: ['coins-1.mp3', 'coins-2.mp3'],
  note: ['note-1.mp3', 'note-2.mp3'],
  page: ['page-1.mp3', 'page-2.mp3'],
};

/** The files a key plays: the universe's own when it names them, else the shared ones. */
export function soundFiles(key: string, universeDir: string | undefined, own: Record<string, string[]> | undefined): string[] {
  const mine = own?.[key];
  if (mine && universeDir !== undefined) return mine.map((f) => `content/${universeDir}/${f}`);
  return (SHARED_SOUNDS[key] ?? []).map((f) => `sfx/${f}`);
}

/** The take to play next: any but the one played last, when there is a choice. */
export function nextTake(count: number, last: number | undefined, random: number): number {
  if (count <= 1) return 0;
  const pick = Math.floor(random * (count - 1));
  return last === undefined ? Math.floor(random * count) : pick >= last ? pick + 1 : pick;
}

/**
 * Sound effects and the motion that goes with them (design bible 09, 11). Every sound has a
 * visible twin: the same log entries drive `motion`, which the fight's figures, the order row
 * and the party strip show. Effects have their own volume; at zero nothing is loaded.
 */
@Injectable({ providedIn: 'root' })
export class SfxService {
  private readonly session = inject(GameSessionService);
  private readonly settings = inject(SettingsService);
  private readonly content = inject(ContentService);
  private readonly last = new Map<string, number>();
  private timers: ReturnType<typeof setTimeout>[] = [];
  private tick = 0;

  readonly volume = computed(() => this.settings.settings().effectsVolume ?? DEFAULT_EFFECTS_VOLUME);

  private readonly beat = computed(() => combatBeat(this.session.lastEvents()));

  /**
   * A class per participant for the last action: `hit-0`, `dodge-1`, `lunge-0`. The number is the
   * action's parity, so the same participant hit twice in a row moves twice.
   */
  readonly motion = computed(() => {
    const beat = this.beat();
    // Only an action that moved somebody turns the parity: one without attacks between two blows must not undo it.
    if (Object.keys(beat.motion).length > 0) this.tick++;
    const tick = this.tick % 2;
    return { of: Object.fromEntries(Object.entries(beat.motion).map(([id, m]) => [id, `${m}-${tick}`])) as Record<string, string> };
  });

  constructor() {
    effect(() => {
      const sounds = [...worldSounds(this.session.lastEvents()), ...this.beat().sounds];
      untracked(() => this.play(sounds));
    });
  }

  /** Plays the sounds one after another; a new call drops what the last one had not started yet. */
  play(keys: readonly string[]): void {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
    if (keys.length === 0 || this.volume() <= 0 || typeof Audio === 'undefined') return;
    keys.forEach((key, i) => {
      if (i === 0) this.playOne(key);
      else this.timers.push(setTimeout(() => this.playOne(key), i * SOUND_GAP_MS));
    });
  }

  private playOne(key: string): void {
    const files = soundFiles(key, this.content.universeDir(), this.session.universe()?.sounds);
    if (files.length === 0) return;
    const take = nextTake(files.length, this.last.get(key), Math.random());
    this.last.set(key, take);
    const audio = new Audio(served(files[take]!));
    audio.volume = this.volume();
    // A sound that cannot play (a missing file, a browser that still blocks audio) is only a sound less.
    audio.play().catch(() => undefined);
  }
}
