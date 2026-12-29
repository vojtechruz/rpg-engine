import { describe, expect, it } from 'vitest';
import {
  EngineError,
  applyEffects,
  actingEnemy,
  combatAbility as abilityOnly,
  combatAttack as attackOnly,
  combatEnemyTurn,
  combatFlee as fleeOnly,
  combatGuard as guardOnly,
  combatUseItem as useItemOnly,
  combatView,
  createContext,
  interact,
  rollDie,
  start,
  travel,
  type GameState,
} from '../src/index.js';
import { alternating, any, force, fx, high, loadExampleSmallFight, low, settled } from './helpers.js';

const ctx = loadExampleSmallFight();
// The rules below are told with the enemies answering at once; the turns themselves have their own tests.
const combatAttack = settled(attackOnly);
const combatGuard = settled(guardOnly);
const combatFlee = settled(fleeOnly);
const combatUseItem = settled(useItemOnly);
const combatAbility = settled(abilityOnly);
const crit = (r: number) => r >= 1 && r <= 4;
const hit = (r: number) => r >= 6 && r <= 10;
const miss = (r: number) => r >= 90 && r <= 95;
const fumble = (r: number) => r >= 96;
/** Picks (target, attack) draw from the same stream: the first of two options is the lower half. */
const first = (r: number) => r <= 50;
const second = (r: number) => r > 50;

/** Starts a two-member party and walks straight into the cellar fight, as the dice order it. */
function rolledCombat(seed = 'combat', rolls: Array<(r: number) => boolean> = []): GameState {
  let { state } = start(ctx, { party: [{ archetype: 'investigator' }, { archetype: 'fighter' }], seed });
  state.flags['cellar-unlocked'] = true;
  state = travel(ctx, state, 'cellar').state;
  return interact(ctx, rolls.length > 0 ? forceD10(state, ...rolls) : state, 'the-ritual').state;
}

/** The same fight in a fixed order: c1, cultist, c2, armed cultist, hound. */
function enterCombat(seed = 'combat'): GameState {
  return alternating(rolledCombat(seed));
}

/** Forces the next d10 rolls (initiative), as `force` does for d100. */
function forceD10(state: GameState, ...wanted: Array<(roll: number) => boolean>): GameState {
  for (let seed = 1; seed < 1_000_000; seed++) {
    let s = seed;
    if (wanted.every((pred) => {
      const r = rollDie(s, 10);
      s = r.state;
      return pred(r.value);
    })) return { ...state, rng: seed };
  }
  throw new Error('no rng state found');
}
const d = (n: number) => (r: number) => r === n;

describe('combat', () => {
  it('orders the fight by initiative: d10 plus a tenth of agility or speed, the party first on a tie', () => {
    // Bonuses: investigator and fighter by agility, cultist 4, armed cultist 4, hound 7.
    const agility = (id: string) => Math.floor(rolledCombat().party.find((c) => c.id === id)!.attributes['agility']! / 10);
    const state = rolledCombat('combat', [d(5), d(5), d(10), d(1), d(5 + agility('c1') - 7)]);
    const cs = state.combat!;
    expect(cs.initiative).toEqual({
      c1: { roll: 5, bonus: agility('c1') },
      c2: { roll: 5, bonus: agility('c2') },
      'cultist-1': { roll: 10, bonus: 4 },
      'armed-cultist-1': { roll: 1, bonus: 4 },
      'hound-1': { roll: 5 + agility('c1') - 7, bonus: 7 },
    });
    // The cultist rolled 14 and opens; the hound ties with c1 and goes after the party member.
    expect(cs.order[0]).toBe('cultist-1');
    expect(cs.order.indexOf('c1')).toBeLessThan(cs.order.indexOf('hound-1'));
    expect(cs.order.at(-1)).toBe('armed-cultist-1');
    expect(cs.turn).toBe(0);
    const view = combatView(ctx, state)!;
    expect(view.actor).toBeUndefined();
    expect(view.enemyTurn?.id).toBe('cultist-1');
    expect(view.order[0]!.initiative).toEqual({ roll: 10, bonus: 4 });
    expect(() => attackOnly(ctx, state, 'cultist-1')).toThrow(/turn/);
  });

  it('plays an enemy turn as an action of its own', () => {
    const state = enterCombat();
    expect(() => combatEnemyTurn(ctx, state)).toThrow(/turn/);
    // c1 shoots; the fight then waits on the cultist.
    const shot = attackOnly(ctx, force(state, low), 'cultist-1');
    expect(shot.events.filter((e) => e.kind === 'attack')).toHaveLength(1);
    expect(actingEnemy(shot.state)?.id).toBe('cultist-1');
    expect(combatView(ctx, shot.state)!.actor).toBeUndefined();
    const answer = combatEnemyTurn(ctx, force(shot.state, any, any, miss));
    expect(answer.events.filter((e) => e.kind === 'attack').map((e) => e.kind === 'attack' && e.attacker)).toEqual(['cultist-1']);
    expect(combatView(ctx, answer.state)!.actor?.id).toBe('c2');
    expect(actingEnemy(answer.state)).toBeUndefined();
  });

  it('sets up enemy instances and the first turn', () => {
    const state = enterCombat();
    const cs = state.combat!;
    expect(cs.order).toEqual(['c1', 'cultist-1', 'c2', 'armed-cultist-1', 'hound-1']);
    expect(cs.turn).toBe(0);
    expect(cs.round).toBe(1);
    expect(cs.enemies.map((e) => [e.id, e.health])).toEqual([
      ['cultist-1', 9],
      ['armed-cultist-1', 9],
      ['hound-1', 15],
    ]);
    expect(state.log.filter((e) => e.kind === 'combat').map((e) => e.kind === 'combat' && e.phase)).toEqual(['start']);
    const view = combatView(ctx, state)!;
    expect(view.actor?.id).toBe('c1');
    expect(view.enemies[0]!.attacks.map((a) => [a.weapon.skill, a.preview.target, a.damage])).toEqual([
      ['firearms', 25],
      ['melee', 5],
    ].map(([s, t]) => [s, t, s === 'firearms' ? 4 : 1]));
    expect(view.flee.allowed).toBe(true);
    expect(view.flee.preview?.target).toBe(0); // 30 - 25 dark - 20 hound, clamped
    expect(view.order.find((o) => o.acting)?.id).toBe('c1');
  });

  it('resolves a player attack by degree and armor and lets enemies answer', () => {
    const state = enterCombat();
    // Success: revolver 4 damage; the cultist swings back and misses; then c2 is up.
    let s = combatAttack(ctx, force(state, low, any, any, miss), 'cultist-1').state;
    expect(s.combat!.enemies[0]!.health).toBe(5);
    expect(s.combat!.turn).toBe(2);
    const attacks = s.log.filter((e) => e.kind === 'attack');
    expect(attacks).toHaveLength(2);
    expect(attacks[0]!.kind === 'attack' && attacks[0]!.damage).toBe(4);
    expect(attacks[1]!.kind === 'attack' && attacks[1]!.attacker).toBe('cultist-1');
    expect(attacks[1]!.kind === 'attack' && attacks[1]!.damage).toBe(0);
    expect(s.party[0]!.skillXp['firearms']).toBe(1);

    // Critical doubles; the hound's armor takes one off.
    s = combatAttack(ctx, force(state, crit, any, any, miss), 'hound-1').state;
    expect(s.combat!.enemies[2]!.health).toBe(15 - (8 - 1));

    // Fumble does nothing.
    s = combatAttack(ctx, force(state, fumble, any, any, miss), 'cultist-1').state;
    expect(s.combat!.enemies[0]!.health).toBe(9);

    expect(() => combatAttack(ctx, state, 'nobody')).toThrow(EngineError);
    expect(() => combatAttack(ctx, state, 'cultist-1', 'lantern')).toThrow(/nothing to attack/);
  });

  it('applies enemy hits with armor, conditions and mental damage', () => {
    const state = enterCombat();
    // c1 attacks; cultist-1 (knife 40 - 25 dark = 15) hits c1: 2 damage - 1 wool coat.
    let s = combatAttack(ctx, force(state, low, first, any, hit), 'cultist-1').state;
    expect(s.party[0]!.resources['health']!.current).toBe(10 - 1);
    // c2 attacks; armed cultist misses; hound bites c2 (55 - 25 = 30): 3 damage, wounded.
    s = combatAttack(ctx, force(s, low, any, any, miss, second, first, hit), 'cultist-1').state;
    const fighter = s.party[1]!;
    expect(fighter.resources['health']!.current).toBe(12 - 3);
    expect(fighter.conditions).toContain('wounded');
    expect(s.combat!.round).toBe(2);
    expect(s.minutes).toBe(state.minutes + 1);

    // Howl damages sanity and ignores armor: hound targets c1, second attack (howl), hit.
    let s2 = combatAttack(ctx, force(s, low, any, any, miss), 'hound-1').state;
    s2 = combatAttack(ctx, force(s2, low, any, any, miss, first, second, hit), 'hound-1').state;
    expect(s2.party[0]!.resources['sanity']!.current).toBe(state.party[0]!.resources['sanity']!.current - 1);
  });

  it('guards until the next own turn', () => {
    const state = enterCombat();
    let s = combatGuard(ctx, force(state, first, any, hit)).state;
    const attack = s.log.filter((e) => e.kind === 'attack').at(-1)!;
    expect(attack.kind === 'attack' && attack.breakdown.map((l) => l.value)).toEqual([40, -25, -20]);
    expect(s.combat!.guarding).toEqual(['c1']);
    s = combatAttack(ctx, force(s, low, any, any, miss, any, any, miss), 'cultist-1').state;
    expect(s.combat!.turn).toBe(0);
    expect(s.combat!.guarding).toEqual([]);
  });

  it('uses items and abilities for a turn', () => {
    const state = enterCombat();
    applyEffects(ctx, state, fx({ type: 'changeResource', resource: 'health', delta: -5, who: 'actor' }));
    let s = combatAbility(ctx, force(state, any, any, miss), 'steady-aim').state;
    expect(s.party[0]!.conditions).toContain('aiming');
    expect(combatView(ctx, s)!.actor?.id).toBe('c2');
    s = combatUseItem(ctx, force(s, any, any, miss, any, any, miss), 'bandage', 'c1').state;
    expect(s.party[0]!.resources['health']!.current).toBe(8);
    expect(s.party[1]!.inventory.find((e) => e.item === 'bandage')?.quantity).toBe(1);
    expect(combatView(ctx, s)!.enemies[0]!.attacks[0]!.preview.target).toBe(45);
    expect(() => combatUseItem(ctx, s, 'knife')).toThrow(/cannot be used/);
  });

  it('flees on a success and pays for a failure', () => {
    const state = enterCombat();
    // athletics 30 - 25 dark - 20 hound = target 0: only a 1 gets out (critical floor).
    const fled = combatFlee(ctx, force(state, (r) => r === 1)).state;
    expect(fled.combat).toBeUndefined();
    expect(fled.ending).toBe('hound-escaped');
    expect(fled.flags['hound-escaped']).toBe(true);

    // Failure: the hound gets a free bite (first attack, hit), then cultist-1 misses and the turn passes to c2.
    const failed = combatFlee(ctx, force(state, high, first, hit, any, any, miss)).state;
    expect(failed.combat).toBeDefined();
    expect(failed.party[0]!.resources['health']!.current).toBe(10 - 2);
    expect(failed.combat!.turn).toBe(2);

    const mandatory = createContext(ctx.universe, { ...ctx.scenario, combats: ctx.scenario.combats.map((c) => ({ ...c, mandatory: true })) });
    expect(() => combatFlee(mandatory, enterCombat())).toThrow(/cannot be fled/);
    expect(combatView(mandatory, enterCombat())!.flee.allowed).toBe(false);
  });

  it('awards loot, counters and the victory effects', () => {
    let state = enterCombat();
    state.party[0]!.conditions.push('aiming');
    const enemyMiss = [any, any, high, any, any, high, any, any, high];
    for (let i = 0; i < 60 && state.combat; i++) {
      const target = state.combat.enemies.find((e) => !e.down)!;
      state = combatAttack(ctx, force(state, crit, ...enemyMiss), target.id).state;
    }
    expect(state.combat).toBeUndefined();
    expect(state.counters['cultists-defeated']).toBe(2);
    expect(state.flags['ritual-interrupted']).toBe(true);
    expect(state.clues['the-ritual']).toBe('resolved');
    expect(state.party[0]!.conditions).not.toContain('aiming');
    expect(state.environment).toEqual([]);
    expect(state.log.some((e) => e.kind === 'combat' && e.phase === 'victory')).toBe(true);
    // Still act 1 here (we skipped the trail), so the scenario goes on.
    expect(state.ending).toBeUndefined();
  });

  it('ends in defeat when everyone is down', () => {
    let state = enterCombat();
    for (const c of state.party) c.resources['health']!.current = 1;
    // c1 misses, cultist-1 drops c1; c2 misses, the armed cultist drops c2.
    state = combatAttack(ctx, force(state, fumble, any, any, hit), 'cultist-1').state;
    expect(state.party[0]!.down).toBe(true);
    expect(combatView(ctx, state)!.actor?.id).toBe('c2');
    state = combatAttack(ctx, force(state, fumble, any, any, hit), 'cultist-1').state;
    expect(state.party.every((c) => c.down)).toBe(true);
    expect(state.combat).toBeUndefined();
    expect(state.ending).toBe('overwhelmed');
    expect(state.party[0]!.conditions).toContain('old-wound');
  });

  it('lets the deadline end the scenario mid-fight', () => {
    let state = enterCombat();
    state.minutes = 959;
    state = combatAttack(ctx, force(state, fumble, any, any, miss), 'cultist-1').state;
    state = combatAttack(ctx, force(state, fumble, any, any, miss, any, any, miss), 'cultist-1').state;
    expect(state.ending).toBe('too-late');
    expect(state.combat).toBeUndefined();
    expect(state.pending).toBeUndefined();
  });
});
