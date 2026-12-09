import { Injectable, signal } from '@angular/core';
import type { CharacterSheet } from '@rpg-engine/core';
import { startDraft, type PartyDraft, type PartyRules } from './party-rules';

/**
 * The party being put together between the campaign pick and the first turn: the archetypes
 * in the slots and the sheets filled in on the character creation screen. Lives only in
 * memory; a reload starts over.
 */
@Injectable({ providedIn: 'root' })
export class PartyDraftService {
  /** Whether a draft was begun: an empty party is a draft too. */
  readonly active = signal(false);
  /** Archetype ids in party order; the first one is the main character. */
  readonly archetypes = signal<string[]>([]);
  /** One sheet per archetype, same order. */
  readonly sheets = signal<CharacterSheet[]>([]);

  /** Starts a draft for a campaign: its own members in the first slots, the rest free. */
  begin(rules: PartyRules): void {
    this.set(startDraft(rules));
    this.active.set(true);
  }

  /** The draft as the slot rules (`party-rules`) take it. */
  value(): PartyDraft {
    return { archetypes: this.archetypes(), sheets: this.sheets() };
  }

  set(draft: PartyDraft): void {
    this.archetypes.set([...draft.archetypes]);
    this.sheets.set(draft.archetypes.map((_, i) => draft.sheets[i] ?? {}));
  }

  update(index: number, patch: (sheet: CharacterSheet) => CharacterSheet): void {
    this.sheets.update((all) => all.map((s, i) => (i === index ? patch(s) : s)));
  }

  reset(index: number): void {
    this.update(index, () => ({}));
  }

  clear(): void {
    this.active.set(false);
    this.archetypes.set([]);
    this.sheets.set([]);
  }
}
