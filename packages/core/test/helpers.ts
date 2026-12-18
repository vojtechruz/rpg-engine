import { resolve } from 'node:path';
import { loadScenario, loadUniverse } from '@rpg-engine/content-schema/node';
import { combatEnemyTurns, createContext, rollDie, type ActionResult, type EngineContext, type GameState } from '../src/index.js';

const root = resolve(import.meta.dirname, '../../../content');

export function loadExample(): EngineContext {
  const universe = loadUniverse(resolve(root, 'universes/lovecraft')).data!;
  const scenario = loadScenario(resolve(root, 'campaigns/missing-scholar/scenarios/the-missing-scholar'), universe).data!;
  return createContext(universe, scenario);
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
