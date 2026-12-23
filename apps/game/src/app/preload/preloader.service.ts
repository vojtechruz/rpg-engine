import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { served } from '../content/assets';
import { ContentService } from '../content/content.service';
import { LanguageService } from '../content/language.service';
import { NarratorService } from '../narrator/narrator.service';
import { GameSessionService } from '../session/game-session.service';
import { SHARED_SOUNDS, soundFiles } from '../sfx/sfx.service';
import { needsOf } from './asset-walk';

/** How long the first screen of a game waits for its painting and opening line before it shows without them. */
export const FIRST_SCREEN_WAIT_MS = 6000;
/** Files fetched ahead at once: few, so what the screen asks for itself is not held back. */
export const AHEAD_AT_ONCE = 3;

interface Connection {
  saveData?: boolean;
  effectiveType?: string;
}

/** A connection the player pays for or waits on: only the place itself is fetched ahead, not its neighbours. */
export function thrifty(connection: Connection | undefined): boolean {
  return connection?.saveData === true || connection?.effectiveType === 'slow-2g' || connection?.effectiveType === '2g';
}

/**
 * Fetches pictures and sounds before the screen needs them (design bible 10 "Loading and
 * cache"). When a game opens, its first screen waits a moment for the place's painting and the
 * opening line; after that the place the party stands in is fetched in the background, then the
 * effects, then the places one step away. The files land in the browser's cache, where the
 * images and the players of sound find them.
 */
@Injectable({ providedIn: 'root' })
export class PreloaderService {
  private readonly session = inject(GameSessionService);
  private readonly content = inject(ContentService);
  private readonly language = inject(LanguageService);

  /** While the first screen of a game waits: how many of its files have come. */
  readonly waiting = signal<{ done: number; total: number } | undefined>(undefined);

  private readonly asked = new Set<string>();
  private queue: string[] = [];
  private active = 0;
  private opened: unknown;
  private planned = '';
  private first: Promise<void> = Promise.resolve();

  constructor() {
    // The narrator's first line of a game waits with the screen, so the voice and the painting come together.
    inject(NarratorService).before = () => this.ready();
    effect(() => {
      this.session.scenario();
      this.session.location();
      this.language.current();
      untracked(() => this.plan());
    });
  }

  /** Resolves when the first screen of the game has what it waits for (at once when nothing is waited for). */
  ready(): Promise<void> {
    this.plan();
    return this.first;
  }

  /** Looks at where the party stands and queues what is not asked for yet. */
  private plan(): void {
    const scenario = this.session.scenario();
    const universe = this.session.universe();
    const place = this.session.location()?.id;
    const scenarioDir = this.content.scenarioDir();
    const universeDir = this.content.universeDir();
    if (!scenario || !universe || place === undefined || scenarioDir === undefined || universeDir === undefined || typeof fetch === 'undefined') return;
    const lang = this.language.current();
    const key = `${scenarioDir}|${place}|${lang}`;
    if (key === this.planned && this.opened === scenario) return;
    this.planned = key;
    const needs = needsOf(scenario, universe, scenarioDir, universeDir, place, lang);
    if (this.opened !== scenario) {
      this.opened = scenario;
      this.hold(needs.first);
    }
    const sounds = Object.keys({ ...SHARED_SOUNDS, ...universe.sounds }).flatMap((k) => soundFiles(k, universeDir, universe.sounds));
    const connection = (navigator as Navigator & { connection?: Connection }).connection;
    // What matters now goes to the head of the queue; what was queued for the place just left waits behind it.
    this.queue = [...needs.here, ...sounds, ...(thrifty(connection) ? [] : needs.near), ...this.queue].filter((u, i, all) => !this.asked.has(u) && all.indexOf(u) === i);
    this.pump();
  }

  /** Fetches the first screen's files at once and holds the screen until they come, or the wait runs out. */
  private hold(urls: string[]): void {
    const fresh = urls.filter((u) => !this.asked.has(u));
    if (fresh.length === 0) return;
    this.waiting.set({ done: 0, total: fresh.length });
    const all = Promise.all(fresh.map((u) => this.fetch(u).then(() => this.waiting.update((w) => w && { ...w, done: w.done + 1 }))));
    const timeout = new Promise<void>((resolve) => setTimeout(resolve, FIRST_SCREEN_WAIT_MS));
    const mine = (this.first = Promise.race([all, timeout]).then(() => {
      if (this.first === mine) this.waiting.set(undefined);
    }));
  }

  private pump(): void {
    while (this.active < AHEAD_AT_ONCE && this.queue.length > 0) {
      const url = this.queue.shift()!;
      if (this.asked.has(url)) continue;
      this.active++;
      void this.fetch(url).then(() => {
        this.active--;
        this.pump();
      });
    }
  }

  /** One file into the browser's cache. A file that does not come is only not there sooner. */
  private fetch(url: string): Promise<void> {
    this.asked.add(url);
    return fetch(served(url))
      .then((res) => res.blob())
      .then(
        () => undefined,
        () => undefined,
      );
  }
}
