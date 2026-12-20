import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadScenario, loadUniverse, validateUniverseRefs, type Item, type Universe } from '@rpg-engine/content-schema/node';
import {
  EngineError,
  combatAttack,
  combatGuard,
  combatReload,
  combatView,
  createContext,
  giveItem,
  interact,
  roundsOf,
  spareRounds,
  start,
  travel,
  type EngineContext,
  type GameState,
} from '../src/index.js';
import { alternating, force } from './helpers.js';

// Ammunition after drd-game's A18: a shot uses a round, a revolver holds six and reloading in a
// fight costs a turn; arrows that miss are picked up after a won fight.
const root = resolve(import.meta.dirname, '../../../content');
const loaded = loadUniverse(resolve(root, 'universes/lovecraft')).data!;
const revolver = loaded.items.find((i) => i.id === 'revolver')!;
const cartridges = loaded.items.find((i) => i.id === 'cartridges')!;
const extra: Item[] = [
  { ...revolver, id: 'bow', name: 'Bow', weapon: { skill: 'firearms', damage: 3, ranged: true, ammo: 'arrow' } },
  { ...cartridges, id: 'arrows', name: 'Arrows', ammo: { type: 'arrow', recoverable: true, reserve: false } },
  { ...cartridges, id: 'silver-cartridges', name: 'Silver cartridges', ammo: { type: 'cartridge', recoverable: false, reserve: true } },
];
const universe: Universe = { ...loaded, items: [...loaded.items, ...extra] };
const scenario = loadScenario(resolve(root, 'campaigns/missing-scholar/scenarios/the-missing-scholar'), loaded).data!;
const ctx = createContext(universe, scenario);

const miss = (r: number) => r >= 90 && r <= 95;

/** The investigator (revolver, twelve cartridges) and the fighter walk into the cellar fight. */
function enterCombat(c: EngineContext = ctx, prepare?: (s: GameState) => void): GameState {
  let { state } = start(c, { party: [{ archetype: 'investigator' }, { archetype: 'fighter' }], seed: 'ammo' });
  prepare?.(state);
  state.flags['cellar-unlocked'] = true;
  state = travel(c, state, 'cellar').state;
  return alternating(interact(c, state, 'the-ritual').state);
}

const gun = (s: GameState) => s.party[0]!.inventory.find((e) => e.item === 'revolver')!;

describe('ammunition', () => {
  it('loads the revolver as a fight begins and fires one round per shot', () => {
    const s = enterCombat();
    expect(gun(s).loaded).toBe(6);
    expect(spareRounds(ctx, s.party[0]!, 'cartridge')).toBe(6);
    const view = combatView(ctx, s)!;
    expect(view.enemies[0]!.attacks[0]!.weapon.ammo).toMatchObject({ loaded: 6, capacity: 6, spare: 6, ready: true, canReload: false });
    const after = combatAttack(ctx, s, 'cultist-1', 'revolver');
    expect(gun(after.state).loaded).toBe(5);
    const shot = after.events.find((e) => e.kind === 'attack' && e.attacker === 'c1');
    expect(shot?.kind === 'attack' && shot.rounds).toBe(5);
  });

  it('will not fire an empty revolver; the default attack falls back to the fists', () => {
    const s = enterCombat();
    gun(s).loaded = 0;
    expect(() => combatAttack(ctx, s, 'cultist-1', 'revolver')).toThrow(EngineError);
    const after = combatAttack(ctx, s, 'cultist-1');
    const shot = after.events.find((e) => e.kind === 'attack' && e.attacker === 'c1');
    expect(shot?.kind === 'attack' && shot.weapon).toEqual({ cs: 'Beze zbraně', en: 'Unarmed' });
    expect(shot?.kind === 'attack' && shot.sound).toBe('unarmed');
    expect(shot?.kind === 'attack' && shot.rounds).toBeUndefined();
  });

  it('reloads in a fight for a turn, from the spare rounds', () => {
    const s = enterCombat();
    gun(s).loaded = 1;
    expect(combatView(ctx, s)!.reloads.map((r) => r.item.id)).toEqual(['revolver']);
    const after = combatReload(ctx, s);
    expect(gun(after.state).loaded).toBe(6);
    expect(spareRounds(ctx, after.state.party[0]!, 'cartridge')).toBe(1);
    expect(after.events.some((e) => e.kind === 'combat' && e.phase === 'reload' && e.who === 'c1')).toBe(true);
    expect(after.state.combat!.order[after.state.combat!.turn]).not.toBe('c1');
  });

  it('keeps reserve rounds (silver) for when the ordinary ones are gone', () => {
    const s = enterCombat(ctx, (st) => st.party[0]!.inventory.unshift({ item: 'silver-cartridges', quantity: 2, equipped: false }));
    // the six loaded at the start came from the ordinary box, the silver ones wait
    expect(spareRounds(ctx, s.party[0]!, 'cartridge')).toBe(8);
    expect(roundsOf(ctx, s.party[0]!, 'cartridge').map((e) => e.item)).toEqual(['cartridges', 'silver-cartridges']);
    s.party[0]!.inventory.find((e) => e.item === 'cartridges')!.quantity = 1;
    gun(s).loaded = 0;
    const after = combatReload(ctx, s);
    expect(gun(after.state).loaded).toBe(3);
    expect(after.state.party[0]!.inventory.some((e) => e.item === 'cartridges')).toBe(false);
    expect(spareRounds(ctx, after.state.party[0]!, 'cartridge')).toBe(0);
  });

  it('cannot reload without spare rounds', () => {
    const s = enterCombat(ctx, (st) => {
      st.party[0]!.inventory = st.party[0]!.inventory.filter((e) => e.item !== 'cartridges');
    });
    expect(gun(s).loaded).toBe(0);
    expect(combatView(ctx, s)!.reloads).toEqual([]);
    expect(() => combatReload(ctx, s)).toThrow(EngineError);
  });

  it('shoots arrows straight from the quiver and picks up those that missed after a won fight', () => {
    const s = enterCombat(ctx, (st) => {
      const inv = st.party[0]!.inventory;
      gun(st).equipped = false;
      inv.push({ item: 'bow', quantity: 1, equipped: true }, { item: 'arrows', quantity: 3, equipped: false });
    });
    const after = combatAttack(ctx, force(s, miss), 'cultist-1', 'bow');
    expect(spareRounds(ctx, after.state.party[0]!, 'arrow')).toBe(2);
    expect(after.state.combat!.missed).toEqual([{ who: 'c1', item: 'arrows' }]);
    const won = structuredClone(after.state);
    for (const e of won.combat!.enemies) {
      e.health = 0;
      e.down = true;
    }
    // Any action ends the fight once nobody stands; a guard by the fighter is the simplest.
    won.combat!.turn = won.combat!.order.indexOf('c2');
    const end = combatGuard(ctx, won).state;
    expect(end.combat).toBeUndefined();
    expect(spareRounds(ctx, end.party[0]!, 'arrow')).toBe(3);
  });

  it('keeps the rounds when a loaded revolver changes hands', () => {
    const s = enterCombat();
    const out = structuredClone(s);
    delete out.combat;
    delete out.pending;
    const given = giveItem(ctx, out, 'c1', 'c2', 'revolver').state;
    expect(spareRounds(ctx, given.party[0]!, 'cartridge')).toBe(12);
  });

  it('checks ammunition in the content', () => {
    const bad: Universe = {
      ...universe,
      items: [
        ...universe.items,
        { ...revolver, id: 'flintlock', weapon: { skill: 'firearms', damage: 3, ranged: true, ammoMax: 1 } },
        { ...revolver, id: 'raygun', weapon: { skill: 'firearms', damage: 3, ranged: true, ammo: 'ray' } },
        { ...cartridges, id: 'loose-shot', stackable: false },
      ],
    };
    const messages = validateUniverseRefs(bad).map((i) => i.message);
    expect(messages).toContainEqual(expect.stringContaining('"flintlock" holds rounds, so it needs weapon.ammo'));
    expect(messages).toContainEqual(expect.stringContaining('no item is ammunition of type "ray"'));
    expect(messages).toContainEqual(expect.stringContaining('"loose-shot" is ammunition, so it must be stackable'));
    const empty = validateUniverseRefs({ ...universe, archetypes: universe.archetypes.map((a) => ({ ...a, items: a.items.filter((i) => i.item !== 'cartridges') })) });
    expect(empty).toContainEqual(expect.objectContaining({ level: 'warning', message: expect.stringContaining('starts without ammunition') }));
  });
});
