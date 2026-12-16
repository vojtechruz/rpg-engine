import { describe, expect, it } from 'vitest';
import {
  addCondition,
  applyEffects,
  changeResource,
  degreeOf,
  effectiveSkill,
  evaluate,
  growSkill,
  nextRandom,
  oddsBand,
  performCheck,
  rollDie,
  seedFromString,
  skillProgress,
  start,
} from '../src/index.js';
import { cond, force, fx, loadExample, low } from './helpers.js';

const ctx = loadExample();
const degrees = ctx.universe.settings.degrees;

describe('rng', () => {
  it('is deterministic and uniform enough', () => {
    const a = nextRandom(42);
    const b = nextRandom(42);
    expect(a).toEqual(b);
    let s = seedFromString('hello');
    const counts = new Array<number>(6).fill(0);
    for (let i = 0; i < 6000; i++) {
      const r = rollDie(s, 6);
      s = r.state;
      counts[r.value - 1] = (counts[r.value - 1] ?? 0) + 1;
    }
    for (const c of counts) expect(c).toBeGreaterThan(800);
    expect(seedFromString('a')).not.toBe(seedFromString('b'));
  });
});

describe('degrees', () => {
  it('follows the universe thresholds', () => {
    expect(degreeOf(9, 45, degrees)).toBe('critical');
    expect(degreeOf(10, 45, degrees)).toBe('success');
    expect(degreeOf(45, 45, degrees)).toBe('success');
    expect(degreeOf(46, 45, degrees)).toBe('partial');
    expect(degreeOf(55, 45, degrees)).toBe('partial');
    expect(degreeOf(56, 45, degrees)).toBe('failure');
    expect(degreeOf(96, 45, degrees)).toBe('fumble');
    expect(degreeOf(97, 98, degrees)).toBe('success');
    expect(degreeOf(1, 0, degrees)).toBe('critical');
    expect(degreeOf(2, 0, degrees)).toBe('partial');
  });

  it('maps targets to odds bands', () => {
    expect(oddsBand(ctx, 10).index).toBe(0);
    expect(oddsBand(ctx, 45).index).toBe(2);
    expect(oddsBand(ctx, 95).index).toBe(4);
    expect(oddsBand(ctx, 150).index).toBe(4);
    expect(oddsBand(ctx, 45).count).toBe(5);
  });
});

describe('characters', () => {
  const { state } = start(ctx, { party: [{ archetype: 'investigator' }, { archetype: 'fighter' }], seed: 'rules' });
  const inv = state.party[0]!;
  const fighter = state.party[1]!;

  it('builds from the archetype with merged stackables', () => {
    expect(inv.main).toBe(true);
    expect(inv.skills['lockpicking']).toBe(45);
    expect(inv.resources['health']).toEqual({ current: 10, max: 10 });
    expect(fighter.resources['health']).toEqual({ current: 12, max: 12 });
    expect(fighter.inventory.find((e) => e.item === 'bandage')?.quantity).toBe(2);
    expect(inv.abilities).toContain('steady-aim');
  });

  it('adds item, perk and condition modifiers with a breakdown', () => {
    const lock = effectiveSkill(ctx, state, inv, 'lockpicking');
    expect(lock.value).toBe(60);
    expect(lock.breakdown.map((l) => l.value)).toEqual([15]);
    expect(effectiveSkill(ctx, state, inv, 'stealth').value).toBe(30);
    expect(effectiveSkill(ctx, state, inv, 'library-use').value).toBe(65);
    const s2 = structuredClone(state);
    addCondition(ctx, s2, s2.party[0]!, 'shaken');
    expect(effectiveSkill(ctx, s2, s2.party[0]!, 'lockpicking').value).toBe(55);
    expect(effectiveSkill(ctx, s2, s2.party[0]!, 'spot').value).toBe(50);
  });

  it('evaluates conditions with who semantics', () => {
    expect(evaluate(ctx, state, cond({ skill: 'melee', gte: 60 }))).toBe(true);
    expect(evaluate(ctx, state, cond({ skill: 'melee', gte: 60, who: 'party-all' }))).toBe(false);
    expect(evaluate(ctx, state, cond({ skill: 'melee', gte: 60, who: 'actor' }), { actorId: 'c1' })).toBe(false);
    expect(evaluate(ctx, state, cond({ item: 'knife', who: 'party', present: true }))).toBe(true);
    expect(evaluate(ctx, state, cond({ item: 'knife', who: 'actor', present: true }), { actorId: 'c1' })).toBe(false);
    expect(evaluate(ctx, state, cond({ all: [{ act: 'act-1' }, { not: { flag: 'x', value: true } }] }))).toBe(true);
    expect(evaluate(ctx, state, cond({ time: { before: 10 } }))).toBe(true);
    expect(evaluate(ctx, state, cond({ clue: 'desk-drawer', state: 'noticed' }))).toBe(false);
    expect(evaluate(ctx, state, undefined)).toBe(true);
  });

  it('grows skills by use, faster on failure', () => {
    const s = structuredClone(state);
    const c = s.party[0]!;
    c.skills['stealth'] = 50;
    for (let i = 0; i < 5; i++) growSkill(ctx, s, c, 'stealth', 'success');
    expect(c.skills['stealth']).toBe(51);
    growSkill(ctx, s, c, 'stealth', 'failure');
    growSkill(ctx, s, c, 'stealth', 'failure');
    growSkill(ctx, s, c, 'stealth', 'failure');
    expect(c.skills['stealth']).toBe(52);
    expect(s.log.filter((e) => e.kind === 'skill').length).toBe(2);
  });

  it('tells how far a skill is on its way to the next point', () => {
    const s = structuredClone(state);
    const c = s.party[0]!;
    c.skills['stealth'] = 50;
    c.skillXp['stealth'] = 0;
    expect(skillProgress(ctx, c, 'stealth')).toEqual({ xp: 0, need: 5 });
    growSkill(ctx, s, c, 'stealth', 'failure');
    expect(skillProgress(ctx, c, 'stealth')).toEqual({ xp: 2, need: 5 });
    c.skills['stealth'] = 100;
    expect(skillProgress(ctx, c, 'stealth')).toBeUndefined();
    expect(skillProgress({ ...ctx, universe: { ...ctx.universe, settings: { ...ctx.universe.settings, skillGrowth: false } } }, c, 'lockpicking')).toBeUndefined();
  });

  it('never earns a perk that has no requirement', () => {
    const s = structuredClone(state);
    const c = s.party[0]!;
    c.perks = c.perks.filter((p) => p !== 'old-soldier');
    c.skills['firearms'] = 150;
    applyEffects(ctx, s, fx({ type: 'changeResource', resource: 'health', delta: 0, who: 'party' }));
    expect(c.perks).not.toContain('old-soldier');
  });

  it('rolls with the forced rng and records the breakdown', () => {
    const s = force(structuredClone(state), low);
    const r = performCheck(ctx, s, s.party[0]!, { skill: 'lockpicking', modifiers: [{ label: 'Good lock', value: -15 }] });
    expect(r.target).toBe(45);
    expect(r.roll).toBeGreaterThanOrEqual(10);
    expect(r.degree).toBe('success');
    expect(r.breakdown.map((l) => l.value)).toEqual([45, 15, -15]);
  });

  it('knocks a character down and applies trauma when a resource hits zero', () => {
    const s = structuredClone(state);
    const f = s.party[1]!;
    changeResource(ctx, s, f, 'health', -20);
    expect(f.down).toBe(true);
    expect(f.conditions).toContain('old-wound');
    expect(f.resources['health']).toEqual({ current: 0, max: 11 });
    expect(s.log.some((e) => e.kind === 'down')).toBe(true);
  });

  it('ends the scenario when everyone is down', () => {
    const s = structuredClone(state);
    applyEffects(ctx, s, fx({ type: 'changeResource', resource: 'health', delta: -99, who: 'party' }));
    expect(s.ending).toBe('too-late');
  });
});
