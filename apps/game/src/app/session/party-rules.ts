import type { Campaign, ScenarioManifest, Universe } from '@rpg-engine/content-schema';
import { CUSTOM_ARCHETYPE, type CharacterSheet } from '@rpg-engine/core';

/**
 * The party of a new campaign as slots: who may come, how many, what may be changed. Pure
 * functions, so the rules are tested apart from the screen (design bible 06, "Character
 * creation").
 */
export interface PartyRules {
  min: number;
  max: number;
  /** `custom`: pick and change; `archetypes`: pick, everyone plays as written; `fixed`: nothing to pick. */
  mode: 'custom' | 'archetypes' | 'fixed';
  /** Archetypes the campaign puts in the first slots: not removable, not changeable. */
  locked: string[];
  /** What "Recommended party" fills the free slots with. */
  recommended: string[];
  /** Whether a slot may hold a custom character (the universe has a template and the party is open). */
  custom: boolean;
}

/** The party as the draft holds it: archetype ids in party order and one sheet each. */
export interface PartyDraft {
  archetypes: string[];
  sheets: CharacterSheet[];
}

type SizeOf = Pick<ScenarioManifest, 'partySize'>;

/** The rules for a campaign's party: the size from its start scenario, the rest from `campaign.party`. */
export function partyRules(universe: Pick<Universe, 'archetypes'> & Partial<Pick<Universe, 'settings'>>, campaign: Pick<Campaign, 'party'> | undefined, scenario: SizeOf | undefined): PartyRules {
  const known = universe.archetypes.map((a) => a.id);
  const { min, max } = scenario?.partySize ?? { min: 1, max: 4 };
  const party = campaign?.party;
  const locked = (party?.members ?? []).filter((id) => known.includes(id)).slice(0, max);
  const wished = (party?.recommended ?? []).filter((id) => known.includes(id));
  const mode = party?.mode === 'fixed' ? 'fixed' : party?.mode === 'archetypes' ? 'archetypes' : 'custom';
  return {
    min,
    max,
    mode,
    custom: mode === 'custom' && universe.settings?.creation.custom !== undefined,
    locked,
    recommended: wished.length > 0 ? wished : known.slice(0, 2),
  };
}

/** A new draft: the campaign's own members in the first slots, the rest free. */
export function startDraft(rules: PartyRules): PartyDraft {
  return { archetypes: [...rules.locked], sheets: rules.locked.map(() => ({})) };
}

/** Whether the slot belongs to the campaign (its member cannot be removed, replaced or changed). */
export function isLocked(rules: PartyRules, index: number): boolean {
  return rules.mode === 'fixed' || index < rules.locked.length;
}

/** Whether the player may add to or take from the party at all. */
export function canAdd(rules: PartyRules, draft: PartyDraft): boolean {
  return rules.mode !== 'fixed' && draft.archetypes.length < rules.max;
}

/** Whether the party already holds the archetype; a custom character may come more than once. */
export function taken(draft: PartyDraft, id: string): boolean {
  return id !== CUSTOM_ARCHETYPE && draft.archetypes.includes(id);
}

/**
 * An archetype joins at the end as written; one already in the party or a full party changes
 * nothing. The custom character joins only where the rules allow it, as often as there is room.
 */
export function addMember(rules: PartyRules, draft: PartyDraft, id: string): PartyDraft {
  if (!canAdd(rules, draft) || taken(draft, id) || (id === CUSTOM_ARCHETYPE && !rules.custom)) return draft;
  return { archetypes: [...draft.archetypes, id], sheets: [...draft.sheets, {}] };
}

/** A free slot's member leaves; the ones behind move up, so dropping the lead makes the next one the lead. */
export function removeMember(rules: PartyRules, draft: PartyDraft, index: number): PartyDraft {
  if (isLocked(rules, index) || index >= draft.archetypes.length) return draft;
  return { archetypes: draft.archetypes.filter((_, i) => i !== index), sheets: draft.sheets.filter((_, i) => i !== index) };
}

/** Another archetype takes a free slot and starts as written; one already in the party changes nothing. */
export function replaceMember(rules: PartyRules, draft: PartyDraft, index: number, id: string): PartyDraft {
  if (isLocked(rules, index) || index >= draft.archetypes.length || draft.archetypes[index] === id || taken(draft, id) || (id === CUSTOM_ARCHETYPE && !rules.custom)) return draft;
  return { archetypes: draft.archetypes.map((a, i) => (i === index ? id : a)), sheets: draft.sheets.map((s, i) => (i === index ? {} : s)) };
}

/** A member becomes the lead (the first slot); only while the campaign names no members of its own. */
export function makeLead(rules: PartyRules, draft: PartyDraft, index: number): PartyDraft {
  if (rules.mode === 'fixed' || rules.locked.length > 0 || index <= 0 || index >= draft.archetypes.length) return draft;
  const order = [index, ...draft.archetypes.map((_, i) => i).filter((i) => i !== index)];
  return { archetypes: order.map((i) => draft.archetypes[i]!), sheets: order.map((i) => draft.sheets[i] ?? {}) };
}

/** The free slots filled with the recommended archetypes, as written; what is already there stays. */
export function fillRecommended(rules: PartyRules, draft: PartyDraft): PartyDraft {
  return rules.recommended.reduce((d, id) => addMember(rules, d, id), draft);
}

/** Whether the party's size is one the scenario starts with. */
export function sizeFits(rules: PartyRules, draft: PartyDraft): boolean {
  return draft.archetypes.length >= rules.min && draft.archetypes.length <= rules.max;
}
