/**
 * The party pick on the title screen: which archetypes start a new campaign, in order (the
 * first is the lead character). Pure functions, so the rules are tested apart from the screen.
 */

/**
 * A click (or Space) on an archetype card: a picked one is dropped, the next one in line becomes
 * the lead when the lead is dropped; an unpicked one joins at the end while the party has room,
 * and a full party stays as it is. Dropping the last one leaves the pick empty: the player
 * chose that, nothing is picked for them.
 */
export function togglePick(selection: readonly string[], id: string, max: number): string[] {
  if (selection.includes(id)) return selection.filter((x) => x !== id);
  return selection.length < max ? [...selection, id] : [...selection];
}

/**
 * The pick when another universe's archetypes come in: the picked ones that exist there stay,
 * in order; when none does, its first two (or as many as it has) are picked.
 */
export function pickForUniverse(selection: readonly string[], archetypeIds: readonly string[], max: number): string[] {
  const kept = selection.filter((id) => archetypeIds.includes(id)).slice(0, max);
  return kept.length > 0 ? kept : archetypeIds.slice(0, Math.min(2, max));
}
