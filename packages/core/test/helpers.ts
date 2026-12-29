import { resolve } from 'node:path';
import { Archetype, Perk, loadScenario, loadUniverse, type Universe } from '@rpg-engine/content-schema/node';
import { combatEnemyTurns, createContext, rollDie, type ActionResult, type EngineContext, type GameState } from '../src/index.js';

const root = resolve(import.meta.dirname, '../../../content');

const items = (list: unknown) => Archetype.shape.items.parse(list);
const kit = (id: string, list: unknown) => ({ id, name: id, items: list });

/**
 * Archetypes written by hand and moved by `settings.creation` (points, shift, kits): the older of
 * the two ways to make a character. Every shipped universe builds its archetypes from the custom
 * template now (see background.test.ts), so the tests of the older way keep these three here.
 */
const classic: Record<string, Partial<Universe['archetypes'][number]>> = {
  investigator: {
    money: 8,
    attributes: { strength: 40, agility: 55, intellect: 70, will: 60, perception: 65, charisma: 50 },
    skills: { spot: 55, occultism: 60, 'library-use': 55, lockpicking: 45, persuasion: 50, intimidation: 20, firearms: 50, melee: 30, dodge: 40, stealth: 35, medicine: 25, athletics: 30 },
    perks: ['bookworm'],
    abilities: ['steady-aim'],
    items: items([{ item: 'revolver', equipped: true }, { item: 'cartridges', quantity: 12 }, { item: 'wool-coat', equipped: true }, { item: 'lockpick-set' }, { item: 'lantern' }]),
    kits: Archetype.shape.kits.parse([
      kit('quiet-hands', [{ item: 'knife', equipped: true }, { item: 'wool-coat', equipped: true }, { item: 'lockpick-set' }, { item: 'lantern' }, { item: 'bandage' }, { item: 'bandage' }]),
    ]),
  },
  fighter: {
    money: 4,
    attributes: { strength: 70, agility: 60, intellect: 40, will: 55, perception: 50, charisma: 40 },
    skills: { spot: 40, occultism: 10, 'library-use': 15, lockpicking: 15, persuasion: 30, intimidation: 55, firearms: 55, melee: 60, dodge: 50, stealth: 30, medicine: 35, athletics: 60 },
    perks: [],
    items: items([{ item: 'knife', equipped: true }, { item: 'bandage' }, { item: 'bandage' }]),
    kits: Archetype.shape.kits.parse([
      kit('service-revolver', [{ item: 'revolver', equipped: true }, { item: 'cartridges', quantity: 12 }, { item: 'wool-coat', equipped: true }, { item: 'bandage' }]),
    ]),
    resources: { health: 12 },
  },
  mystic: {
    money: 6,
    attributes: { strength: 35, agility: 45, intellect: 65, will: 75, perception: 55, charisma: 55 },
    skills: { spot: 45, occultism: 70, 'library-use': 60, lockpicking: 20, persuasion: 45, intimidation: 25, firearms: 30, melee: 25, dodge: 35, stealth: 40, medicine: 30, athletics: 25 },
    perks: [],
    items: items([{ item: 'whisky' }]),
    kits: Archetype.shape.kits.parse([kit('lantern-bearer', [{ item: 'lantern' }, { item: 'knife', equipped: true }])]),
  },
};

/** The lovecraft universe with the hand-written archetypes above, one picked perk and no backgrounds. */
export function exampleUniverse(): Universe {
  const loaded = loadUniverse(resolve(root, 'universes/lovecraft')).data!;
  const custom = loaded.settings.creation.custom;
  return {
    ...loaded,
    archetypes: loaded.archetypes.map((a) => ({ ...a, background: undefined, ...classic[a.id] })),
    perks: [
      ...loaded.perks,
      Perk.parse({ id: 'old-soldier', name: 'Old soldier', modifiers: [{ skill: 'firearms', value: 5 }, { skill: 'dodge', value: 5 }] }),
    ],
    settings: {
      ...loaded.settings,
      creation: { ...loaded.settings.creation, ...(custom ? { custom: { ...custom, backgrounds: [], perks: ['bookworm', 'old-soldier', 'good-listener'], perkPicks: 1 } } : {}) },
    },
  };
}

export function loadExample(): EngineContext {
  const universe = exampleUniverse();
  const scenario = loadScenario(resolve(root, 'campaigns/missing-scholar/scenarios/the-missing-scholar'), universe).data!;
  return createContext(universe, scenario);
}

/**
 * The example with the cellar fight cut back to one plain cultist beside the armed one and the hound.
 * The mechanics tests script that fight die by die; the shipped fight has two weaker plain cultists.
 */
export function loadExampleSmallFight(): EngineContext {
  const ctx = loadExample();
  const combats = ctx.scenario.combats.map((c) =>
    c.id === 'cellar-ritual' ? { ...c, enemies: c.enemies.map((e) => (e.enemy === 'cultist' ? { enemy: e.enemy, count: 1 } : e)) } : c,
  );
  return createContext(ctx.universe, { ...ctx.scenario, combats });
}

/** Finds an RNG state whose next d100 rolls satisfy the predicates in order. */
export function rngFor(...wanted: Array<(roll: number) => boolean>): number {
  for (let seed = 1; seed < 1_000_000; seed++) {
    let s = seed;
    let ok = true;
    for (const pred of wanted) {
      const r = rollDie(s, 100);
      s = r.state;
      if (!pred(r.value)) {
        ok = false;
        break;
      }
    }
    if (ok) return seed;
  }
  throw new Error('no rng state found');
}

export const low = (r: number) => r >= 10 && r <= 20;
export const high = (r: number) => r >= 80 && r <= 95;
export const any = () => true;

/** Returns a copy of the state with the RNG forced so the next rolls go as wanted. */
export function force(state: GameState, ...wanted: Array<(roll: number) => boolean>): GameState {
  return { ...state, rng: rngFor(...wanted) };
}

/**
 * Puts a fight just begun into a fixed order (party and enemies alternating, the party first), so a
 * test does not hang on the initiative rolls.
 */
export function alternating(state: GameState): GameState {
  const combat = state.combat;
  if (!combat) return state;
  const party = state.party.map((c) => c.id);
  const order: string[] = [];
  for (let i = 0; i < Math.max(party.length, combat.enemies.length); i++) {
    const p = party[i];
    const e = combat.enemies[i];
    if (p !== undefined) order.push(p);
    if (e !== undefined) order.push(e.id);
  }
  combat.order = order;
  combat.turn = 0;
  return state;
}

/** A combat action followed by the enemies' turns, on one stream of dice. */
export function settled<A extends unknown[]>(action: (ctx: EngineContext, ...rest: A) => ActionResult) {
  return (ctx: EngineContext, ...rest: A): ActionResult => {
    const own = action(ctx, ...rest);
    const theirs = combatEnemyTurns(ctx, own.state);
    return { state: theirs.state, events: [...own.events, ...theirs.events] };
  };
}

import { Condition, Effect } from '@rpg-engine/content-schema';

/** Parses a condition literal so schema defaults (e.g. `who`) apply, as in loaded content. */
export const cond = (c: unknown): Condition => Condition.parse(c);
export const fx = (...effects: unknown[]): Effect[] => effects.map((e) => Effect.parse(e));
