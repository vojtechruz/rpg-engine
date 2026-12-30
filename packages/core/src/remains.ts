import { resolveText, type Area, type Clue, type Effect, type Enemy, type LocalizedText, type RemainsClue } from '@rpg-engine/content-schema';
import type { EngineContext } from './context.js';
import type { GameState, RemainsState } from './state.js';

/*
 * What a fallen enemy leaves in the room (06 "Remains"): an area of the location the party can
 * step up to, with clues of its own. Nothing here is written by the scenario's locations: the
 * area and its clues are built from the state (which remains lie where) and from content (what
 * the enemy kind leaves, what the fight adds to it), under ids that begin with the remains' id.
 */

/** Whose folder a clue's or an area's images are relative to. */
export type AssetSource = 'scenario' | 'universe';

export interface RemainsArea {
  area: Area;
  remains: RemainsState;
  enemy: Enemy;
}

export interface FoundClue {
  clue: Clue;
  locationId: string;
  source: AssetSource;
}

const SEARCH: LocalizedText = { cs: 'Prohledat', en: 'Search' };
const FOUND: Record<string, string> = { cs: 'Našli jste: ', en: 'You find: ' };
const EMPTY: LocalizedText = { cs: 'Nic, co by stálo za to vzít.', en: 'Nothing worth taking.' };

/** The id the remains of an enemy kind get after a fight; a repeat of the fight gets a number. */
export function remainsId(state: GameState, combatId: string, enemyId: string): string {
  const base = `fallen-${combatId}-${enemyId}`;
  const taken = new Set((state.remains ?? []).map((r) => r.id));
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

/** Where the next remains lie on the room's painting when the fight does not say: along the floor. */
export function remainsSpot(state: GameState, locationId: string): { x: number; y: number } {
  const n = (state.remains ?? []).filter((r) => r.location === locationId).length;
  // A lying figure is about a quarter of the painting wide: three fit side by side, the next lie a row behind.
  const spots = [
    { x: 0.5, y: 0.84 },
    { x: 0.2, y: 0.84 },
    { x: 0.8, y: 0.84 },
    { x: 0.35, y: 0.72 },
    { x: 0.65, y: 0.72 },
    { x: 0.08, y: 0.72 },
    { x: 0.92, y: 0.72 },
  ];
  return spots[n % spots.length]!;
}

function fromRemains(r: RemainsState, c: RemainsClue): Clue {
  return { ...c, id: `${r.id}-${c.id}`, area: r.id, blocksProgress: false, repeatable: false };
}

/** "Search": the clue every remains has, which hands over what the fallen carried. */
function searchClue(ctx: EngineContext, r: RemainsState, enemy: Enemy): Clue {
  const text: Record<string, string> = {};
  for (const lang of ctx.universe.languages) {
    const names = r.loot.map((l) => {
      const name = ctx.items.get(l.item)?.name;
      return (name !== undefined ? resolveText(name, lang, 'en') : l.item) + (l.quantity > 1 ? ` ×${l.quantity}` : '');
    });
    text[lang] = names.length > 0 ? `${FOUND[lang] ?? FOUND['en']}${names.join(', ')}.` : resolveText(EMPTY, lang, 'en');
  }
  const effects: Effect[] = r.loot.map((l) => ({ type: 'addItem', item: l.item, quantity: l.quantity, who: 'actor' }));
  const search = enemy.remains?.search;
  return {
    id: `${r.id}-search`,
    label: search?.label ?? SEARCH,
    position: search?.position ?? { x: 0.5, y: 0.6 },
    imageWhen: 'open',
    area: r.id,
    blocksProgress: false,
    repeatable: false,
    costMinutes: search?.costMinutes ?? 2,
    interaction: { type: 'describe', text, effects },
  };
}

/** The remains lying in a location, each as an area to step up to. */
export function remainsAreas(ctx: EngineContext, state: GameState, locationId: string): RemainsArea[] {
  const out: RemainsArea[] = [];
  for (const r of state.remains ?? []) {
    if (r.location !== locationId) continue;
    const enemy = ctx.enemies.get(r.enemy);
    const def = enemy?.remains;
    if (!enemy || !def) continue;
    const area: Area = { id: r.id, label: def.label, position: r.position, ...(def.closeup !== undefined ? { image: def.closeup } : {}), ...(def.description !== undefined ? { description: def.description } : {}) };
    out.push({ area, remains: r, enemy });
  }
  return out;
}

/** The clues on the remains lying in a location: the kind's own, the fight's, and "search" where the kind has loot. */
export function remainsClues(ctx: EngineContext, state: GameState, locationId: string): FoundClue[] {
  const out: FoundClue[] = [];
  for (const { remains: r, enemy } of remainsAreas(ctx, state, locationId)) {
    for (const c of enemy.remains?.clues ?? []) out.push({ clue: fromRemains(r, c), locationId, source: 'universe' });
    const group = ctx.combats.get(r.combat)?.enemies.find((g) => g.enemy === r.enemy);
    // What only this fight's fallen carry (a letter in this one's pocket) lies on the first of them.
    if (!r.another) for (const c of group?.remains?.clues ?? []) out.push({ clue: fromRemains(r, c), locationId, source: 'scenario' });
    // A kind that carries nothing (a beast) has nothing to search; one that might, always can be.
    if (enemy.loot.length > 0) out.push({ clue: searchClue(ctx, r, enemy), locationId, source: 'universe' });
  }
  return out;
}

/** A clue by id: one the scenario wrote into a location, or one on remains. */
export function findClue(ctx: EngineContext, state: GameState, clueId: string): FoundClue | undefined {
  const written = ctx.clues.get(clueId);
  if (written) return { ...written, source: 'scenario' };
  const r = (state.remains ?? []).find((x) => clueId.startsWith(`${x.id}-`));
  return r ? remainsClues(ctx, state, r.location).find((c) => c.clue.id === clueId) : undefined;
}

/** Every clue of a location as the state has it: the written ones, then those on remains. */
export function cluesAt(ctx: EngineContext, state: GameState, locationId: string): FoundClue[] {
  const written = ctx.locations.get(locationId)?.clues ?? [];
  return [...written.map((clue) => ({ clue, locationId, source: 'scenario' as const })), ...remainsClues(ctx, state, locationId)];
}
