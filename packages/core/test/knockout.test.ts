import { describe, expect, it } from 'vitest';
import { choose, combatAttack, createContext, interact, locationView, start, travel, weaponOptions, type ActionResult, type GameState } from '../src/index.js';
import { alternating, force, loadExample, low } from './helpers.js';

// Blows with the flat (as in the sister game): harm that knocks out and does not wound. The one
// knocked out lies in the room alive, and what becomes of him is decided there.
const full = loadExample();
const ctx = createContext(full.universe, { ...full.scenario, combats: full.scenario.combats.map((c) => ({ ...c, onVictory: [], onFlee: [] })) });
const MAN = 'fallen-cellar-ritual-cultist';

/** The cellar fight with c1 on turn and every enemy but `cultist-1` dead. */
function duel(): GameState {
  let { state } = start(ctx, { party: [{ archetype: 'investigator' }, { archetype: 'fighter' }], seed: 'knockout' });
  state.flags['cellar-unlocked'] = true;
  state = travel(ctx, state, 'cellar').state;
  const s = structuredClone(alternating(interact(ctx, state, 'the-ritual').state));
  for (const e of s.combat!.enemies) if (e.id !== 'cultist-1') Object.assign(e, { health: 0, down: true });
  s.combat!.turn = s.combat!.order.indexOf('c1');
  // In the dark of the cellar the investigator would miss: make the blow land.
  s.party[0]!.skills['melee'] = 150;
  return s;
}
const fist = (s: GameState) => weaponOptions(ctx, s.party[0]!).find((w) => !w.ranged)!;
const flat = (s: GameState): ActionResult => combatAttack(ctx, force(s, low), 'cultist-1', fist(s).item?.id, true);
/** One blow with the flat ends the fight: the harm so far is already all the health he has. */
function knockedOut(shadow?: number): ActionResult {
  const s = duel();
  const foe = s.combat!.enemies.find((e) => e.id === 'cultist-1')!;
  foe.shadow = shadow ?? foe.health;
  return flat(s);
}
const body = (s: GameState) => s.remains!.find((r) => r.id === MAN)!;
const cluesOn = (s: GameState) => locationView(ctx, s).clues.filter((c) => c.clue.area === MAN).map((c) => c.clue.id);
const knives = (s: GameState) => s.party.reduce((n, c) => n + c.inventory.reduce((m, e) => m + (e.item === 'knife' ? e.quantity : 0), 0), 0);

describe('knocked out', () => {
  it('refuses the flat with a firearm and against what cannot be knocked out', () => {
    const s = duel();
    const gun = weaponOptions(ctx, s.party[0]!).find((w) => w.ranged);
    expect(gun).toBeDefined();
    expect(() => combatAttack(ctx, s, 'cultist-1', gun!.item?.id, true)).toThrow(/up close/);
    const h = duel();
    Object.assign(h.combat!.enemies.find((e) => e.id === 'hound-1')!, { health: 5, down: false });
    expect(() => combatAttack(ctx, h, 'hound-1', fist(h).item?.id, true)).toThrow(/cannot be knocked out/);
  });

  it('adds up harm that wounds nobody, and knocks out once it is more than the health left', () => {
    const hit = flat(duel());
    const foe = hit.state.combat!.enemies.find((e) => e.id === 'cultist-1')!;
    const blow = hit.events.find((e) => e.kind === 'attack');
    expect(blow).toMatchObject({ flat: true });
    const harm = blow?.kind === 'attack' ? blow.damage : 0;
    expect(harm).toBeGreaterThan(0);
    expect(foe).toMatchObject({ health: foe.maxHealth, shadow: harm, down: false });

    const won = knockedOut();
    expect(won.events.some((e) => e.kind === 'combat' && e.phase === 'enemy-out')).toBe(true);
    expect(won.state.combat).toBeUndefined();
    const after = won.events.find((e) => e.kind === 'aftermath');
    expect(after).toMatchObject({ result: 'victory', out: [MAN] });
    // He is not among the fallen: of the two cultists only the dead one is.
    expect(after?.kind === 'aftermath' ? after.fallen.find((f) => f.enemy === 'cultist')?.count : undefined).toBe(1);
  });

  it('leaves him in the room alive, with only the question what to do with him', () => {
    const state = knockedOut().state;
    expect(body(state)).toMatchObject({ alive: 'out', health: 4, loot: [{ item: 'knife', quantity: 1 }] });
    const area = locationView(ctx, state).areas.find((a) => a.area.id === MAN)!;
    expect(area.area.label).toMatchObject({ en: 'Cultist · unconscious' });
    expect(cluesOn(state)).toEqual([`${MAN}-fate`]);
  });

  it('binds him as a captive who can be looked over and searched', () => {
    const state = choose(ctx, knockedOut().state, { clue: `${MAN}-fate` }, 'bind').state;
    expect(body(state)).toMatchObject({ alive: 'bound' });
    expect(body(state).health).toBeUndefined();
    expect(locationView(ctx, state).areas.find((a) => a.area.id === MAN)!.area.label).toMatchObject({ en: 'Cultist · bound' });
    expect(cluesOn(state)).toEqual([`${MAN}-fate`, `${MAN}-wrist`, `${MAN}-search`]);
    // A captive stays when the party goes and comes back.
    const back = travel(ctx, travel(ctx, state, 'hallway').state, 'cellar').state;
    expect(body(back)).toMatchObject({ alive: 'bound' });
  });

  it('finishes him, and a body lies there', () => {
    const state = choose(ctx, knockedOut().state, { clue: `${MAN}-fate` }, 'kill').state;
    expect(body(state).alive).toBeUndefined();
    expect(cluesOn(state)).toEqual([`${MAN}-fate`, `${MAN}-wrist`, `${MAN}-search`]);
    expect(locationView(ctx, state).clues.find((c) => c.clue.id === `${MAN}-fate`)?.display).toBe('resolved');
  });

  it('leaves him: what he carried is taken, and he is gone once the party is', () => {
    const before = knockedOut().state;
    const state = choose(ctx, before, { clue: `${MAN}-fate` }, 'leave').state;
    expect(knives(state)).toBe(knives(before) + 1);
    expect(body(state)).toMatchObject({ alive: 'left', loot: [] });
    expect(cluesOn(state)).toEqual([`${MAN}-fate`]);
    expect(travel(ctx, state, 'hallway').state.remains!.some((r) => r.id === MAN)).toBe(false);
  });

  it('lets one nobody decided on come round and go, with what he carried', () => {
    const before = knockedOut().state;
    const gone = travel(ctx, before, 'hallway').state;
    expect(gone.remains!.some((r) => r.id === MAN)).toBe(false);
    expect(knives(gone)).toBe(knives(before));
    // The dead of the same fight still lie there.
    expect(gone.remains!.length).toBe(before.remains!.length - 1);
  });

  it('kills with waking when the flat did more than four times the health he had left', () => {
    // Health 4: waking costs a quarter of the harm, rounded up, so 13 and more is more than he has.
    const state = choose(ctx, knockedOut(13).state, { clue: `${MAN}-fate` }, 'bind');
    expect(body(state.state).alive).toBeUndefined();
    expect(state.events.some((e) => e.kind === 'text' && /did not come round/.test(JSON.stringify(e.text)))).toBe(true);
  });

  it('lets a bound captive be questioned where the fight wrote a dialogue for him, and nobody else', () => {
    const combats = full.scenario.combats.map((c) => ({ ...c, onVictory: [], onFlee: [], enemies: c.enemies.map((g) => (g.enemy === 'cultist' ? { ...g, remains: { clues: [], none: false, ...g.remains, interrogation: 'witness' } } : g)) }));
    const asked = createContext(full.universe, { ...full.scenario, combats });
    const on = (st: GameState) => locationView(asked, st).clues.filter((c) => c.clue.area === MAN).map((c) => c.clue.id);
    const out = knockedOut().state;
    expect(on(out)).toEqual([`${MAN}-fate`]);
    expect(on(choose(asked, out, { clue: `${MAN}-fate` }, 'kill').state)).not.toContain(`${MAN}-ask`);
    const bound = choose(asked, out, { clue: `${MAN}-fate` }, 'bind').state;
    expect(on(bound)).toContain(`${MAN}-ask`);
    expect(interact(asked, bound, `${MAN}-ask`).state.pending).toMatchObject({ type: 'dialogue', dialogue: 'witness' });
  });
});
