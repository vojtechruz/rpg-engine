import { describe, expect, it } from 'vitest';
import { applyEffects, casebook, combatEnemyTurn, combatGuard, createContext, interact, locationView, remainsCloseup, remainsFigure, start, travel, type EngineContext, type GameState } from '../src/index.js';
import { alternating, force, fx, high, loadExample, loadExampleSmallFight, low } from './helpers.js';

// What a fallen enemy leaves (06 "Remains"): a cultist stays in the room as an area with clues of
// its own and "search". The example's other kinds leave remains too; here they are written
// without, so the tests also cover a kind that leaves nothing.
const loaded = loadExampleSmallFight();
const example = { ...loaded, universe: { ...loaded.universe, enemies: loaded.universe.enemies.map((e) => (e.id === 'cultist' ? e : { ...e, remains: undefined })) } };
/** The cellar fight without its ending, so the party can look around afterwards. */
const ctx = createContext(example.universe, { ...example.scenario, combats: example.scenario.combats.map((c) => ({ ...c, onVictory: [], onFlee: [] })) });

function enterCombat(c: EngineContext = ctx): GameState {
  let { state } = start(c, { party: [{ archetype: 'investigator' }, { archetype: 'fighter' }], seed: 'remains' });
  state.flags['cellar-unlocked'] = true;
  state = travel(c, state, 'cellar').state;
  return alternating(interact(c, state, 'the-ritual').state);
}

/** Drops the named enemies (all of them when none is named) and lets c1's guard end or pass the turn. */
function drop(state: GameState, ...ids: string[]): GameState {
  const s = structuredClone(state);
  for (const e of s.combat!.enemies) {
    if (ids.length > 0 && !ids.includes(e.id)) continue;
    e.health = 0;
    e.down = true;
  }
  return s;
}

const BODY = 'fallen-cellar-ritual-cultist';
/** Knives the party carries: the fighter starts with one. */
const knives = (s: GameState) => s.party.reduce((n, c) => n + c.inventory.reduce((m, e) => m + (e.item === 'knife' ? e.quantity : 0), 0), 0);

describe('remains', () => {
  it('leaves the rounds an enemy did not fire, and makes it fight up close once they are out', () => {
    const scenario = { ...loaded.scenario, combats: loaded.scenario.combats.map((c) => ({ ...c, onVictory: [], onFlee: [] })) };
    const real = createContext(loaded.universe, scenario);
    const rounds = (s: GameState) => s.remains?.find((r) => r.enemy === 'armed-cultist')?.loot.find((l) => l.item === 'cartridges')?.quantity;
    // Nothing fired: the cylinder and the six in his pocket lie with him, beside the revolver.
    expect(rounds(combatGuard(real, drop(enterCombat(real))).state)).toBe(12);

    // One round only: the shot empties the revolver, the next turn is the butt, and no rounds are left.
    const one = createContext({ ...loaded.universe, enemies: loaded.universe.enemies.map((e) => (e.id === 'armed-cultist' ? { ...e, attacks: e.attacks.map((a) => (a.ammo ? { ...a, ammo: { ...a.ammo, rounds: 1, reserve: 0 } } : a)) } : e)) }, scenario);
    const turnWith = (c: typeof one) => (s: GameState) => {
      const next = structuredClone(s);
      next.combat!.turn = next.combat!.order.indexOf('armed-cultist-1');
      return combatEnemyTurn(c, next);
    };
    const turnOf = turnWith(one);
    const shot = turnOf(enterCombat(one));
    expect(shot.events.find((e) => e.kind === 'attack')).toMatchObject({ weapon: { en: 'Revolver' }, empty: true });
    const blow = turnOf(shot.state);
    const second = blow.events.find((e) => e.kind === 'attack');
    expect(second).toMatchObject({ weapon: { en: 'Pistol whip' } });
    expect(second).not.toHaveProperty('empty');
    const after = structuredClone(blow.state);
    after.combat!.turn = after.combat!.order.indexOf('c1');
    for (const c of after.party) c.down = false;
    expect(rounds(combatGuard(one, drop(after)).state)).toBeUndefined();

    // Two in the weapon, three carried: two shots, a turn spent reloading, and the last load is one short.
    const spare = createContext({ ...loaded.universe, enemies: loaded.universe.enemies.map((e) => (e.id === 'armed-cultist' ? { ...e, attacks: e.attacks.map((a) => (a.ammo ? { ...a, ammo: { ...a.ammo, rounds: 2, reserve: 3 } } : a)) } : e)) }, scenario);
    const turn = turnWith(spare);
    const told = (r: ReturnType<typeof turn>) => r.events.find((e) => e.kind === 'attack' || (e.kind === 'combat' && e.phase === 'reload'));
    let step = turn(enterCombat(spare));
    expect(told(step)).toMatchObject({ kind: 'attack', weapon: { en: 'Revolver' } });
    step = turn(step.state);
    // Empty, but there is more in the pocket: the log does not say the rounds are out.
    expect(told(step)).toMatchObject({ kind: 'attack', weapon: { en: 'Revolver' } });
    expect(told(step)).not.toHaveProperty('empty');
    step = turn(step.state);
    expect(told(step)).toMatchObject({ kind: 'combat', phase: 'reload', who: 'armed-cultist-1' });
    step = turn(step.state);
    expect(told(step)).toMatchObject({ kind: 'attack', weapon: { en: 'Revolver' } });
    // One loaded and one carried are left.
    const left = structuredClone(step.state);
    left.combat!.turn = left.combat!.order.indexOf('c1');
    for (const c of left.party) c.down = false;
    expect(rounds(combatGuard(spare, drop(left)).state)).toBe(2);
    step = turn(step.state);
    step = turn(step.state);
    expect(told(step)).toMatchObject({ kind: 'combat', phase: 'reload' });
    step = turn(step.state);
    expect(told(step)).toMatchObject({ kind: 'attack', weapon: { en: 'Revolver' }, empty: true, sound: 'firearm' });
    expect(told(turn(step.state))).toMatchObject({ kind: 'attack', weapon: { en: 'Pistol whip' }, sound: 'blunt' });
  });

  it('shows the fallen on the floor of the room the fight was in, and a bound captive as bound', () => {
    const scenario = { ...loaded.scenario, combats: loaded.scenario.combats.map((c) => ({ ...c, onVictory: [], onFlee: [] })) };
    // The small fight drops what the cellar fight says about its cultists; the ground is read from the fight as written.
    const full = loadExample();
    const real = createContext(full.universe, { ...full.scenario, combats: full.scenario.combats.map((c) => ({ ...c, onVictory: [], onFlee: [] })) });
    const state = combatGuard(real, drop(enterCombat(real))).state;
    const view = locationView(real, state);
    // The cellar fight names stone flags for its cultists: the body and its marks are the versions painted on them.
    const cultist = loaded.universe.enemies.find((e) => e.id === 'cultist')!;
    expect(view.areas.find((a) => a.area.id === BODY)!.area.image).toBe(cultist.remains!.grounds['flags']!.closeup);
    expect(view.clues.find((c) => c.clue.id === `${BODY}-wrist`)!.clue.image).toBe(cultist.remains!.grounds['flags']!.clues['wrist']);
    // A fight that names no ground, or one the kind has no picture for, keeps the kind's own views.
    const armed = loaded.universe.enemies.find((e) => e.id === 'armed-cultist')!;
    const body = state.remains!.find((r) => r.enemy === 'armed-cultist')!;
    expect(remainsCloseup(real, body, armed)).toBe(armed.remains!.closeup);
    expect(remainsFigure(body, armed)).toBe(armed.remains!.image);
    // Bound, he has his own figure and close view; on a named floor the bound view of that floor wins.
    const bound = { ...body, alive: 'bound' as const };
    expect(remainsFigure(bound, armed)).toBe(armed.remains!.bound!.image);
    expect(remainsCloseup(real, bound, armed)).toBe(armed.remains!.bound!.closeup);
    const onBoards = createContext(loaded.universe, { ...scenario, combats: scenario.combats.map((c) => ({ ...c, enemies: c.enemies.map((g) => (g.enemy === 'armed-cultist' && g.remains ? { ...g, remains: { ...g.remains, ground: 'salt-boards' } } : g)) })) });
    expect(remainsCloseup(onBoards, body, armed)).toBe(armed.remains!.grounds['salt-boards']!.closeup);
    expect(remainsCloseup(onBoards, bound, armed)).toBe(armed.remains!.grounds['salt-boards']!.boundCloseup);
  });

  it('hands over as many pieces of loot as the kind carries', () => {
    const scenario = { ...loaded.scenario, combats: loaded.scenario.combats.map((c) => ({ ...c, onVictory: [], onFlee: [] })) };
    const many = createContext({ ...loaded.universe, enemies: loaded.universe.enemies.map((e) => (e.id === 'cultist' ? { ...e, loot: [{ item: 'knife', chance: 100, quantity: 3 }] } : e)) }, scenario);
    const state = combatGuard(many, drop(enterCombat(many))).state;
    expect(state.remains?.find((r) => r.enemy === 'cultist')?.loot).toEqual([{ item: 'knife', quantity: 3 }]);
  });

  it('has nothing to search on a kind that carries nothing', () => {
    const real = createContext(loaded.universe, { ...loaded.scenario, combats: loaded.scenario.combats.map((c) => ({ ...c, onVictory: [], onFlee: [] })) });
    const state = combatGuard(real, drop(enterCombat(real))).state;
    const ids = locationView(real, state).clues.map((c) => c.clue.id);
    expect(ids).toContain('fallen-cellar-ritual-hound-neck');
    expect(ids).not.toContain('fallen-cellar-ritual-hound-search');
    expect(ids).toContain('fallen-cellar-ritual-armed-cultist-search');
  });

  it('leaves the fallen in the room with what they carried, and tells the aftermath', () => {
    const entered = enterCombat();
    const won = combatGuard(ctx, drop(entered));
    const state = won.state;
    expect(state.combat).toBeUndefined();
    expect(state.remains).toEqual([
      { id: BODY, location: 'cellar', enemy: 'cultist', combat: 'cellar-ritual', count: 1, position: { x: 0.5, y: 0.84 }, loot: [{ item: 'knife', quantity: 1 }] },
    ]);
    const aftermath = won.events.find((e) => e.kind === 'aftermath');
    expect(aftermath).toMatchObject({
      combat: 'cellar-ritual',
      result: 'victory',
      fallen: [{ enemy: 'cultist', count: 1 }, { enemy: 'armed-cultist', count: 1 }, { enemy: 'hound', count: 1 }],
      remains: [BODY],
      // The armed cultist leaves nothing here, so his revolver and its rounds, six loaded and six carried, are picked up as the fight ends.
      loot: [expect.objectContaining({ item: 'revolver', quantity: 1 }), expect.objectContaining({ item: 'cartridges', quantity: 12 })],
      recovered: [],
    });
    // The knife lies with the body, not in anybody's pack yet.
    expect(knives(state)).toBe(knives(entered));
  });

  it('lays every one of the fallen down as a body of its own, where the fight says it stood', () => {
    const full = loadExample();
    const letter = { id: 'letter', label: { en: 'Letter' }, position: { x: 0.5, y: 0.5 }, interaction: { type: 'describe' as const, text: { en: 'A letter.' }, effects: [] } };
    const combats = full.scenario.combats.map((c) => ({
      ...c,
      onVictory: [],
      onFlee: [],
      enemies: c.enemies.map((g) => (g.enemy === 'cultist' ? { ...g, remains: { positions: [{ x: 0.3, y: 0.7, size: 1 }, { x: 0.6, y: 0.8, size: 0.6 }], clues: [letter as never], none: false } } : g)),
    }));
    const two = createContext(full.universe, { ...full.scenario, combats });
    const state = combatGuard(two, drop(enterCombat(two))).state;
    const bodies = state.remains!.filter((r) => r.enemy === 'cultist');
    expect(bodies).toEqual([
      { id: BODY, location: 'cellar', enemy: 'cultist', combat: 'cellar-ritual', count: 1, position: { x: 0.3, y: 0.7 }, loot: [{ item: 'knife', quantity: 1 }] },
      { id: `${BODY}-2`, location: 'cellar', enemy: 'cultist', combat: 'cellar-ritual', count: 1, another: true, position: { x: 0.6, y: 0.8 }, size: 0.6, loot: [{ item: 'knife', quantity: 1 }] },
    ]);
    const view = locationView(two, state);
    const on = (id: string) => view.clues.filter((c) => c.clue.area === id).map((c) => c.clue.id);
    // The tattoo every one of them wears and the pockets are on both; the letter only this fight adds lies on the first.
    expect(on(BODY)).toEqual([`${BODY}-wrist`, `${BODY}-letter`, `${BODY}-search`]);
    expect(on(`${BODY}-2`)).toEqual([`${BODY}-2-wrist`, `${BODY}-2-search`]);
    // Searching one hands over one knife; the other body keeps its own.
    const before = knives(state);
    const searched = interact(two, state, `${BODY}-2-search`).state;
    expect(knives(searched)).toBe(before + 1);
    expect(locationView(two, searched).clues.find((c) => c.clue.id === `${BODY}-search`)?.display).not.toBe('resolved');
  });

  it('shows the remains as an area of the room with the kind’s clues and search', () => {
    const state = combatGuard(ctx, drop(enterCombat())).state;
    const view = locationView(ctx, state);
    const area = view.areas.find((a) => a.area.id === BODY)!;
    expect(area.remains?.enemy.id).toBe('cultist');
    expect(area.area.image).toBe('images/enemies/remains-cultist.webp');
    expect(area.done).toBe(false);
    const there = view.clues.filter((c) => c.clue.area === BODY);
    expect(there.map((c) => [c.clue.id, c.source, c.phase])).toEqual([
      [`${BODY}-wrist`, 'universe', 'look'],
      [`${BODY}-search`, 'universe', 'act'],
    ]);
  });

  it('hands the loot over on search and finds the tattoo with a look', () => {
    let state = combatGuard(ctx, drop(enterCombat())).state;
    const before = state.minutes;
    state = interact(ctx, state, `${BODY}-search`).state;
    expect(state.clues[`${BODY}-search`]).toBe('resolved');
    expect(state.party[0]!.inventory.find((e) => e.item === 'knife')?.quantity).toBe(1);
    expect(state.minutes).toBe(before + 2);
    // Searched once: nothing is handed over twice.
    expect(() => interact(ctx, state, `${BODY}-search`)).toThrow(/not available/);

    const missed = interact(ctx, force(state, high), `${BODY}-wrist`).state;
    expect(missed.clues[`${BODY}-wrist`]).toBeUndefined();
    expect(locationView(ctx, missed).clues.find((c) => c.clue.id === `${BODY}-wrist`)?.display).toBe('resolved');

    state = interact(ctx, force(state, low), `${BODY}-wrist`).state;
    expect(state.clues[`${BODY}-wrist`]).toBe('resolved');
    expect(locationView(ctx, state).areas.find((a) => a.area.id === BODY)?.done).toBe(true);
    // The casebook keeps what the body told.
    expect(casebook(ctx, state).findings.map((f) => f.clue.id)).toContain(`${BODY}-wrist`);
  });

  it('leaves only those already down after a flight, and nothing where the fight says so', () => {
    // Only the cultist is down; c1's guard passes the turn, then the fight is dropped as fled.
    const fleeing = createContext(example.universe, { ...example.scenario, combats: example.scenario.combats.map((c) => ({ ...c, onFlee: [] })) });
    const state = drop(enterCombat(fleeing), 'cultist-1');
    state.combat!.turn = 0;
    // athletics against the hound: only a 1 gets out.
    const fled = fleeFrom(fleeing, state);
    expect(fled.remains?.map((r) => [r.id, r.count])).toEqual([[BODY, 1]]);
    expect(fled.log.find((e) => e.kind === 'aftermath')).toMatchObject({ result: 'flee', fallen: [{ enemy: 'cultist', count: 1 }] });

    const sea = createContext(example.universe, {
      ...example.scenario,
      combats: example.scenario.combats.map((c) => ({ ...c, onVictory: [], enemies: c.enemies.map((g) => ({ ...g, remains: { clues: [], none: true } })) })),
    });
    const before = enterCombat(sea);
    const gone = combatGuard(sea, drop(before)).state;
    expect(gone.remains).toBeUndefined();
    // Nothing stays, so what the cultist carried is picked up at once.
    expect(knives(gone)).toBe(knives(before) + 1);
  });

  it('adds the fight’s own clues and clears the room on an effect', () => {
    const letter = {
      id: 'letter',
      label: 'Letter',
      imageWhen: 'open' as const,
      costMinutes: 0,
      interaction: { type: 'describe' as const, text: 'A letter in the breast pocket.', effects: [] },
    };
    const written = createContext(example.universe, {
      ...example.scenario,
      combats: example.scenario.combats.map((c) => ({
        ...c,
        onVictory: [],
        enemies: c.enemies.map((g) => (g.enemy === 'cultist' ? { ...g, remains: { position: { x: 0.2, y: 0.7 }, clues: [letter], none: false } } : g)),
      })),
    });
    const state = combatGuard(written, drop(enterCombat(written))).state;
    expect(state.remains![0]!.position).toEqual({ x: 0.2, y: 0.7 });
    const letterView = locationView(written, state).clues.find((c) => c.clue.id === `${BODY}-letter`);
    expect(letterView?.source).toBe('scenario');
    applyEffects(written, state, fx({ type: 'clearRemains' }));
    expect(state.remains).toEqual([]);
    expect(locationView(written, state).areas.some((a) => a.remains)).toBe(false);
  });
});

import { combatFlee } from '../src/index.js';
function fleeFrom(c: EngineContext, state: GameState): GameState {
  return combatFlee(c, force(state, (r) => r === 1)).state;
}
