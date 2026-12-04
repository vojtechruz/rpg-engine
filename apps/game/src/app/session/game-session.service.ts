import { Injectable, computed, inject, signal } from '@angular/core';
import type { Exit, Location, Scenario } from '@rpg-engine/content-schema';
import { ContentService } from '../content/content.service';

/**
 * Minimal play state for the skeleton: where the party is and what time it is.
 * The real engine (rules, checks, effects, saves) will replace this; the UI
 * talks to it only through signals and a few commands.
 */
@Injectable({ providedIn: 'root' })
export class GameSessionService {
  private readonly content = inject(ContentService);

  readonly scenario = this.content.scenario;
  readonly universe = this.content.universe;
  readonly locationId = signal<string | undefined>(undefined);
  readonly minutes = signal(0);
  readonly actIndex = signal(0);
  readonly flags = signal<ReadonlySet<string>>(new Set());
  readonly log = signal<string[]>([]);

  readonly act = computed(() => this.scenario()?.acts[this.actIndex()]);
  readonly location = computed<Location | undefined>(() => {
    const id = this.locationId();
    return this.scenario()?.locations.find((l) => l.id === id);
  });
  readonly place = computed<Location | undefined>(() => {
    const loc = this.location();
    if (!loc) return undefined;
    if (loc.kind === 'place') return loc;
    return this.scenario()?.locations.find((l) => l.id === loc.parent);
  });
  readonly places = computed<Location[]>(() => {
    const act = this.act();
    const s = this.scenario();
    if (!act || !s) return [];
    return act.locations.map((id) => s.locations.find((l) => l.id === id)).filter((l): l is Location => l !== undefined);
  });
  readonly clock = computed(() => {
    const s = this.scenario();
    if (!s) return '';
    const total = s.startsAt.hour * 60 + s.startsAt.minute + this.minutes();
    const day = s.startsAt.day + Math.floor(total / 1440);
    const hh = String(Math.floor((total % 1440) / 60)).padStart(2, '0');
    const mm = String(total % 60).padStart(2, '0');
    return `Day ${day}, ${hh}:${mm}`;
  });
  readonly minutesLeft = computed(() => {
    const deadline = this.act()?.deadlineMinute;
    return deadline === undefined ? undefined : Math.max(0, deadline - this.minutes());
  });

  start(scenario: Scenario): void {
    this.locationId.set(scenario.startLocation);
    this.minutes.set(0);
    this.actIndex.set(0);
    this.flags.set(new Set());
    this.log.set([`Started "${this.name(scenario)}"`]);
  }

  /** Whether an exit is open. Only flag conditions are evaluated in the skeleton. */
  isOpen(exit: Exit): boolean {
    const c = exit.condition;
    if (!c) return true;
    if ('flag' in c) return this.flags().has(c.flag) === c.value;
    return true;
  }

  travel(exit: Exit): void {
    if (!this.isOpen(exit)) return;
    this.minutes.update((m) => m + exit.costMinutes);
    this.locationId.set(exit.to);
    const target = this.scenario()?.locations.find((l) => l.id === exit.to);
    this.log.update((l) => [...l, `${this.clock()} · moved to ${target ? this.name(target) : exit.to} (${exit.costMinutes} min)`]);
  }

  private name(x: { name: Scenario['name'] }): string {
    return typeof x.name === 'string' ? x.name : Object.values(x.name)[0] ?? '';
  }
}
