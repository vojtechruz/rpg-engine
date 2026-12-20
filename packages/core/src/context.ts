import { customArchetype } from './creation.js';
import type {
  Ability,
  Archetype,
  Clue,
  Combat,
  Dialogue,
  Enemy,
  Item,
  Location,
  Merchant,
  Perk,
  RandomEvent,
  Resource,
  Scenario,
  Skill,
  StatusCondition,
  Universe,
} from '@rpg-engine/content-schema';
import { ScriptRegistry } from './registry.js';

/** Content plus indexes, built once per loaded scenario. Never changes during play. */
export interface EngineContext {
  universe: Universe;
  scenario: Scenario;
  scripts: ScriptRegistry;
  skills: Map<string, Skill>;
  resources: Map<string, Resource>;
  conditions: Map<string, StatusCondition>;
  perks: Map<string, Perk>;
  items: Map<string, Item>;
  abilities: Map<string, Ability>;
  enemies: Map<string, Enemy>;
  archetypes: Map<string, Archetype>;
  events: Map<string, RandomEvent>;
  locations: Map<string, Location>;
  clues: Map<string, { clue: Clue; locationId: string }>;
  dialogues: Map<string, Dialogue>;
  combats: Map<string, Combat>;
  merchants: Map<string, Merchant>;
}

const byId = <T extends { id: string }>(xs: T[]): Map<string, T> => new Map(xs.map((x) => [x.id, x]));

export function createContext(universe: Universe, scenario: Scenario, scripts = new ScriptRegistry()): EngineContext {
  const custom = customArchetype(universe);
  return {
    universe,
    scenario,
    scripts,
    skills: byId(universe.skills),
    resources: byId(universe.resources),
    conditions: byId(universe.conditions),
    perks: byId(universe.perks),
    items: byId(universe.items),
    abilities: byId(universe.abilities),
    enemies: byId(universe.enemies),
    // The custom character's template plays as one more archetype.
    archetypes: byId([...universe.archetypes, ...(custom ? [custom] : [])]),
    events: byId(universe.events),
    locations: byId(scenario.locations),
    clues: new Map(scenario.locations.flatMap((l) => l.clues.map((c) => [c.id, { clue: c, locationId: l.id }] as const))),
    dialogues: byId(scenario.dialogues),
    combats: byId(scenario.combats),
    merchants: byId(scenario.merchants),
  };
}
