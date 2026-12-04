import { describe, expect, it } from 'vitest';
import { EngineError, deserializeState, parseGameState, serializeState, start, summarizeState, travel } from '../src/index.js';
import { loadExample } from './helpers.js';

const ctx = loadExample();

describe('saves', () => {
  it('summarizes a state for a slot card', () => {
    let { state } = start(ctx, { party: [{ archetype: 'investigator', name: 'Petra' }, { archetype: 'fighter' }], seed: 'save' });
    state = travel(ctx, state, 'professors-study').state;
    const s = summarizeState(ctx, state);
    expect(s.scenarioId).toBe('the-missing-scholar');
    expect(s.locationName).toEqual({ cs: 'Profesorova pracovna', en: "Professor's study" });
    expect([s.day, s.hour, s.minute]).toEqual([1, 8, 1]);
    expect(s.party.map((p) => p.name)).toEqual(['Petra', { cs: 'Bojovník', en: 'Fighter' }]);
    expect(s.cluesTotal).toBeGreaterThan(5);
    expect(s.inCombat).toBe(false);
    expect(s.ending).toBeUndefined();
  });

  it('round-trips through JSON and keeps playing identically', () => {
    const { state } = start(ctx, { party: [{ archetype: 'mystic' }], seed: 'rt' });
    const copy = deserializeState(ctx, serializeState(state));
    expect(copy).toEqual(state);
    const a = travel(ctx, state, 'professors-study').state;
    const b = travel(ctx, copy, 'professors-study').state;
    expect(b).toEqual(a);
  });

  it('rejects foreign or broken saves', () => {
    expect(() => parseGameState({ version: 2 })).toThrow(EngineError);
    expect(() => parseGameState('nope')).toThrow(/not a save/);
    expect(() => deserializeState(ctx, '{')).toThrow(/valid JSON/);
    const { state } = start(ctx, { party: [{ archetype: 'mystic' }], seed: 'x' });
    expect(() => deserializeState(ctx, serializeState({ ...state, scenarioId: 'other' }))).toThrow(/other/);
  });
});
