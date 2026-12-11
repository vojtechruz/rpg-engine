import { describe, expect, it } from 'vitest';
import { DEV_COMMANDS, completeDevCommand, devIds, interact, parseDevCommand, runDevCommand, start, summarizeState, type GameState } from '../src/index.js';
import { loadExample } from './helpers.js';

// The developer console: a line becomes a request, a request a new state marked as touched.
const ctx = loadExample();
const ids = devIds(ctx);
const party = [{ archetype: 'investigator', main: true }, { archetype: 'fighter' }];
const begin = () => start(ctx, { party, seed: 'dev' }).state;

function run(state: GameState, line: string): GameState {
  const parsed = parseDevCommand(ctx, state, line);
  if (!parsed.ok) throw new Error(`${line}: ${parsed.error}`);
  return runDevCommand(ctx, state, parsed.request).state;
}
const error = (state: GameState, line: string) => {
  const parsed = parseDevCommand(ctx, state, line);
  return parsed.ok ? undefined : parsed.error;
};
const count = (state: GameState, member: number, item: string) =>
  state.party[member]!.inventory.filter((e) => e.item === item).reduce((n, e) => n + e.quantity, 0);

describe('developer console', () => {
  it('leaves the input state alone and marks the new one', () => {
    const state = begin();
    const next = run(state, 'flag met-the-witness');
    expect(state.flags['met-the-witness']).toBeUndefined();
    expect(state.dev).toBeUndefined();
    expect(next.flags['met-the-witness']).toBe(true);
    expect(next.dev).toBeDefined();
    expect(summarizeState(ctx, next).dev).toBe(true);
    expect(summarizeState(ctx, state).dev).toBeUndefined();
    expect(run(next, 'flag met-the-witness off').flags['met-the-witness']).toBe(false);
  });

  it('moves the party, the clock and the act', () => {
    const state = begin();
    const far = ids.location.find((id) => id !== state.locationId)!;
    expect(run(state, `goto ${far}`).locationId).toBe(far);
    expect(run(state, 'time 90').minutes).toBe(state.minutes + 90);
    const act = ids.act[ids.act.length - 1]!;
    const moved = run(state, `act ${act}`);
    expect(ctx.scenario.acts[moved.actIndex]!.id).toBe(act);
    expect(moved.log.some((e) => e.kind === 'act' && e.act === act)).toBe(true);
  });

  it('names the acting member with @', () => {
    const state = begin();
    const [a, b] = state.party;
    const paid = run(state, '@2 money 5');
    expect(paid.party[1]!.money).toBe((b!.money ?? 0) + 5);
    expect(paid.party[0]!.money).toBe(a!.money);
    const item = ids.item[0]!;
    const given = run(state, `@${b!.id} give ${item} 2`);
    expect(count(given, 1, item)).toBe(count(state, 1, item) + 2);
    expect(count(given, 0, item)).toBe(count(state, 0, item));
    expect(error(state, '@9 heal')).toMatch(/no party member/);
  });

  it('sets a skill and queues rolls without touching the dice', () => {
    const state = begin();
    const skill = ids.skill[0]!;
    expect(run(state, `skill ${skill} 77`).party[0]!.skills[skill]).toBe(77);
    const queued = run(run(state, 'roll 1 100'), 'roll 50');
    expect(queued.dev?.rolls).toEqual([1, 100, 50]);
    expect(queued.rng).toBe(state.rng);
    expect(run(queued, 'roll clear').dev?.rolls).toBeUndefined();
  });

  it('a queued roll decides the next check', () => {
    const found = [...ctx.clues.values()].find((c) => c.clue.interaction.type === 'check');
    expect(found).toBeDefined();
    const there = run(run(begin(), `goto ${found!.locationId}`), `clue ${found!.clue.id}`);
    for (const [roll, degree] of [
      [1, 'critical'],
      [100, 'fumble'],
    ] as const) {
      const result = interact(ctx, run(there, `roll ${roll}`), found!.clue.id);
      const check = result.events.find((e) => e.kind === 'check' && !e.check.passive);
      expect(check?.kind === 'check' && check.check.roll).toBe(roll);
      expect(check?.kind === 'check' && check.check.degree).toBe(degree);
      expect(result.state.dev?.rolls).toEqual([]);
    }
  });

  it('heals the party and ends or drops a fight', () => {
    const state = begin();
    const resource = ctx.universe.settings.primaryResource;
    const hurt = run(state, `res ${resource} -3 party`);
    expect(hurt.party.every((c, i) => c.resources[resource]!.current === state.party[i]!.resources[resource]!.current - 3)).toBe(true);
    const healed = run(hurt, 'heal');
    expect(healed.party.every((c) => c.resources[resource]!.current === c.resources[resource]!.max && !c.down)).toBe(true);
    const combat = ids.combat[0]!;
    const fighting = run(state, `fight ${combat}`);
    expect(fighting.combat?.combat).toBe(combat);
    const freed = run(fighting, 'free');
    expect(freed.combat).toBeUndefined();
    expect(freed.pending).toBeUndefined();
    const won = run(fighting, 'win');
    expect(won.combat).toBeUndefined();
    expect(won.log.some((e) => e.kind === 'combat' && e.phase === 'victory')).toBe(true);
    expect(() => run(state, 'win')).toThrow(/no fight/);
  });

  it('takes any content effect as JSON', () => {
    const state = begin();
    expect(run(state, 'effect {"type":"setFlag","flag":"raw"}').flags['raw']).toBe(true);
    expect(run(state, 'effect [{"type":"setFlag","flag":"one"},{"type":"passTime","minutes":5}]').minutes).toBe(state.minutes + 5);
    expect(error(state, 'effect {"type":"nope"}')).toBeDefined();
    expect(error(state, 'effect {oops')).toMatch(/JSON/);
  });

  it('refuses typos instead of doing nothing', () => {
    const state = begin();
    expect(error(state, 'goto nowhere-at-all')).toMatch(/unknown location/);
    expect(error(state, `goto ${ids.location[0]!.slice(0, 3)}`)).toMatch(/did you mean/);
    expect(error(state, 'fly away')).toMatch(/unknown command/);
    expect(error(state, 'time soon')).toMatch(/whole number/);
    expect(error(state, 'roll 0')).toMatch(/1\.\.100/);
    expect(error(state, 'money 5 everyone')).toMatch(/party/);
    expect(error(state, '')).toMatch(/empty/);
  });

  it('completes command names and ids', () => {
    expect(completeDevCommand(ctx, 'got')).toEqual(['goto ']);
    const first = ids.location[0]!;
    expect(completeDevCommand(ctx, `goto ${first.slice(0, 2)}`)).toContain(`goto ${first}`);
    expect(completeDevCommand(ctx, `@2 give ${ids.item[0]!}`)).toContain(`@2 give ${ids.item[0]!}`);
    expect(completeDevCommand(ctx, 'heal x')).toEqual([]);
    expect(new Set(DEV_COMMANDS.map((c) => c.name)).size).toBe(DEV_COMMANDS.length);
  });
});
