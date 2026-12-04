import { resolve } from 'node:path';
import { loadScenario, loadUniverse } from '@rpg-engine/content-schema/node';
import { createContext, rollDie, type EngineContext, type GameState } from '../src/index.js';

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

import { Condition, Effect } from '@rpg-engine/content-schema';

/** Parses a condition literal so schema defaults (e.g. `who`) apply, as in loaded content. */
export const cond = (c: unknown): Condition => Condition.parse(c);
export const fx = (...effects: unknown[]): Effect[] => effects.map((e) => Effect.parse(e));
