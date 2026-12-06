import { Injectable, signal } from '@angular/core';
import type { CharacterSheet } from '@rpg-engine/core';

/**
 * The party being put together between the main menu and the first turn:
 * the archetypes picked in the menu and the sheets filled in on the character
 * creation screen. Lives only in memory; a reload starts over.
 */
@Injectable({ providedIn: 'root' })
export class PartyDraftService {
  /** Archetype ids in party order; the first one is the main character. */
  readonly archetypes = signal<string[]>([]);
  /** One sheet per archetype, same order. */
  readonly sheets = signal<CharacterSheet[]>([]);

  /** Starts a draft from the menu's selection with empty sheets. */
  begin(archetypes: string[]): void {
    this.archetypes.set([...archetypes]);
    this.sheets.set(archetypes.map(() => ({})));
  }

  update(index: number, patch: (sheet: CharacterSheet) => CharacterSheet): void {
    this.sheets.update((all) => all.map((s, i) => (i === index ? patch(s) : s)));
  }

  reset(index: number): void {
    this.update(index, () => ({}));
  }

  clear(): void {
    this.archetypes.set([]);
    this.sheets.set([]);
  }
}
