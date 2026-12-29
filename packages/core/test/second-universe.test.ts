import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadScenario, loadUniverse } from '@rpg-engine/content-schema/node';
import { EngineError, choose, clockView, combatFlee, combatView, createContext, goalsView, interact, locationView, start, travel } from '../src/index.js';
import { alternating, force, low } from './helpers.js';

// The second universe exists to show the core is world-agnostic: it has no
// mental resource, other attributes, skills and resources, exact odds and no
// skill growth. Nothing in the core names a lovecraft entity, so the same
// engine must play it unchanged.
const root = resolve(import.meta.dirname, '../../../content');
const universe = loadUniverse(resolve(root, 'universes/drift')).data!;
const scenario = loadScenario(resolve(root, 'campaigns/cold-start/scenarios/dead-signal'), universe).data!;
const ctx = createContext(universe, scenario);
const noEvent = (r: number) => r > 30;

describe('the second universe', () => {
  it('starts with the universe resources and archetypes, no sanity in sight', () => {
    const { state } = start(ctx, { party: [{ archetype: 'engineer', name: 'Ada' }, { archetype: 'marine' }], seed: 'drift' });
    expect(state.universeId).toBe('drift');
    expect(Object.keys(state.party[0]!.resources).sort()).toEqual(['health', 'power']);
    expect(state.party[1]!.resources['health']).toEqual({ current: 10, max: 10 });
    expect(Object.keys(state.party[0]!.skills)).toContain('zero-g');
    expect(universe.settings.mentalResource).toBeUndefined();
    expect(clockView(ctx, state)).toEqual({ day: 1, hour: 6, minute: 0, untilDeadline: 180 });
    expect(state.log.map((e) => e.kind).slice(0, 3)).toEqual(['act', 'move', 'narration']);
  });

  it('plays through to the good ending with controlled dice', () => {
    let { state } = start(ctx, { party: [{ archetype: 'engineer' }, { archetype: 'marine' }], seed: 'drift' });
    expect(state.locationId).toBe('airlock');
    expect(() => travel(ctx, state, 'command-deck')).toThrow(EngineError);

    // The locker is a plain describe; the door panel is a choice whose hack option opens the way.
    state = interact(ctx, state, 'locker').state;
    expect(state.party[0]!.inventory.find((i) => i.item === 'power-cell')?.quantity).toBe(2);
    state = choose(ctx, force(state, low), { clue: 'door-panel' }, 'hack').state;
    expect(state.flags['doors-open']).toBe(true);
    expect(state.minutes).toBe(10);

    state = travel(ctx, force(state, noEvent), 'docking-ring').state;
    state = travel(ctx, force(state, noEvent), 'command-deck').state;
    state = interact(ctx, force(state, low), 'log-terminal').state;
    expect(state.party.some((p) => p.inventory.some((i) => i.item === 'black-box'))).toBe(true);
    state = travel(ctx, force(state, noEvent), 'reactor-room').state;
    expect(locationView(ctx, state).clues.map((c) => c.clue.id)).toEqual(['drones']);

    // The drones are a fight; the engine builds it from the universe's enemies and lets the party flee on zero-g.
    const fight = alternating(interact(ctx, state, 'drones').state);
    expect([...fight.combat!.order].sort()).toEqual(['c1', 'c2', 'maintenance-drone-1', 'maintenance-drone-2']);
    expect(new Set(combatView(ctx, fight)!.enemies[0]!.attacks.map((a) => a.weapon.skill))).toEqual(new Set(['brawling']));
    const fled = combatFlee(ctx, force(fight, low)).state;
    expect(fled.combat).toBeUndefined();
    expect(fled.ending).toBeUndefined();

    // Winning reveals the breaker and takes the drones' mark away with them; repairing it completes the act and ends the scenario.
    state.flags['drones-down'] = true;
    expect(locationView(ctx, state).clues.map((c) => c.clue.id)).toEqual(['breaker']);
    const power = state.party[0]!.resources['power']!.current;
    state = choose(ctx, force(state, low), { clue: 'breaker' }, 'reroute').state;
    expect(state.flags['power-restored']).toBe(true);
    expect(state.party[0]!.resources['power']!.current).toBe(power - 3);
    expect(goalsView(ctx, state).every((g) => g.met)).toBe(true);
    expect(state.ending).toBe('signal-sent');
  });
});
