import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadContentRoot, loadScenario, loadUniverse } from '@rpg-engine/content-schema/node';
import {
  EngineError,
  choose,
  continueCampaign,
  createContext,
  endScenario,
  interact,
  locationView,
  nextScenario,
  parseGameState,
  serializeState,
  start,
  summarizeState,
  travel,
  type GameState,
} from '../src/index.js';
import { force, low } from './helpers.js';

// A campaign is a graph of scenarios: the ending of one picks the next, and
// the party walks on with everything it has become. The example campaign has
// three scenarios; the second only exists when the professor survived the
// first, the third only when the second brought him home.
const root = resolve(import.meta.dirname, '../../../content');
const content = loadContentRoot(root);
const campaign = content.campaigns.get('missing-scholar')!;
const universe = loadUniverse(resolve(root, 'universes/lovecraft')).data!;
const first = createContext(universe, loadScenario(resolve(root, 'campaigns/missing-scholar/scenarios/the-missing-scholar'), universe).data!);
const harbor = createContext(universe, loadScenario(resolve(root, 'campaigns/missing-scholar/scenarios/the-old-harbor'), universe).data!);
const archive = createContext(universe, loadScenario(resolve(root, 'campaigns/missing-scholar/scenarios/the-orders-archive'), universe).data!);
const noEvent = (r: number) => r > 30;

/** A party that went through the cellar: hurt, shaken, scarred, better at spotting and carrying the Order's medallion. */
function afterTheCellar(ending: string): GameState {
  const state = structuredClone(start(first, { party: [{ archetype: 'investigator', main: true }, { archetype: 'fighter' }], seed: 'campaign', campaignId: 'missing-scholar' }).state);
  const lead = state.party[0]!;
  lead.resources['health']!.current = 1;
  lead.conditions.push('shaken', 'nightmares');
  lead.skills['spot'] = (lead.skills['spot'] ?? 0) + 5;
  lead.inventory.push({ item: 'order-medallion', quantity: 1, equipped: false });
  state.flags['knows-the-cellar'] = true;
  state.minutes = 700;
  endScenario(first, state, ending);
  return state;
}

describe('campaign flow', () => {
  it('branches on the final state and ends when no branch matches', () => {
    expect(nextScenario(campaign, first, afterTheCellar('ritual-interrupted'))).toEqual({ scenario: 'the-old-harbor', restBefore: true });
    expect(nextScenario(campaign, first, afterTheCellar('hound-escaped'))).toEqual({ scenario: 'the-old-harbor', restBefore: true });
    expect(nextScenario(campaign, first, afterTheCellar('too-late'))).toBeUndefined();
    const running = start(first, { party: [{ archetype: 'investigator' }], seed: 'x' }).state;
    expect(() => nextScenario(campaign, first, running)).toThrow(EngineError);
  });

  it('carries the party, flags and history into the next scenario, rested', () => {
    const done = afterTheCellar('ritual-interrupted');
    const { state, events } = continueCampaign(harbor, done, { rest: true, seed: 'harbor' });
    expect(state.scenarioId).toBe('the-old-harbor');
    expect(state.campaignId).toBe('missing-scholar');
    expect(state.history).toEqual([{ scenario: 'the-missing-scholar', ending: 'ritual-interrupted', minutes: 700 }]);
    expect(state.minutes).toBe(0);
    expect(state.locationId).toBe('fish-market');
    expect(Object.keys(state.clues).every((id) => harbor.clues.has(id))).toBe(true); // nothing from the cellar
    expect(events.map((e) => e.kind)).toContain('act');

    const lead = state.party[0]!;
    expect(lead.resources['health']!.current).toBe(lead.resources['health']!.max);
    expect(lead.conditions).toEqual(['nightmares']); // a rest heals "shaken"; a trauma stays
    expect(lead.skills['spot']).toBe(done.party[0]!.skills['spot']);
    expect(lead.inventory.some((i) => i.item === 'order-medallion')).toBe(true);
    expect(state.flags).toMatchObject({ 'professor-alive': true, 'knows-the-order': true, 'knows-the-cellar': true });

    expect(summarizeState(harbor, state)).toMatchObject({ campaignId: 'missing-scholar', scenariosCompleted: 1, scenarioId: 'the-old-harbor' });
  });

  it('without a rest keeps the wounds but nobody starts the scenario down', () => {
    const done = afterTheCellar('hound-escaped');
    done.party[1]!.resources['health']!.current = 0;
    done.party[1]!.down = true;
    const { state } = continueCampaign(harbor, done, { rest: false });
    expect(state.party[0]!.resources['health']!.current).toBe(1);
    expect(state.party[0]!.conditions).toEqual(['shaken', 'nightmares']);
    expect(state.party[1]!.resources['health']!.current).toBe(1);
    expect(state.party[1]!.down).toBe(false);
  });

  it('refuses to move on before the ending or into another universe', () => {
    const running = start(first, { party: [{ archetype: 'investigator' }], seed: 'x' }).state;
    expect(() => continueCampaign(harbor, running, { rest: true })).toThrow(EngineError);
    const drift = loadUniverse(resolve(root, 'universes/drift')).data!;
    const other = createContext(drift, loadScenario(resolve(root, 'campaigns/cold-start/scenarios/dead-signal'), drift).data!);
    expect(() => continueCampaign(other, afterTheCellar('ritual-interrupted'), { rest: true })).toThrow(EngineError);
  });

  it('plays the harbor with what the party brought from the cellar', () => {
    let state = continueCampaign(harbor, afterTheCellar('ritual-interrupted'), { rest: true, seed: 'harbor' }).state;
    // The medallion from the ritual fight opens mouths without a roll.
    expect(() => travel(harbor, state, 'salt-warehouse')).toThrow(EngineError);
    state = interact(harbor, state, 'fishermen').state;
    state = choose(harbor, state, { clue: 'fishermen' }, 'medallion').state;
    expect(state.flags['warehouse-named']).toBe(true);
    state = travel(harbor, force(state, noEvent), 'salt-warehouse').state;
    state = travel(harbor, state, 'warehouse-floor').state;
    state = interact(harbor, state, 'the-guard').state;
    state = choose(harbor, state, { clue: 'the-guard' }, 'medallion').state;
    expect(state.flags['guard-passed']).toBe(true);
    state = travel(harbor, state, 'warehouse-office').state;
    // Knowing of the Order (a flag from the first scenario) unlocks the question.
    state = interact(harbor, state, 'the-professor').state;
    state = choose(harbor, state, { clue: 'the-professor' }, 'ask-first').state;
    expect(state.flags).toMatchObject({ 'order-leader-named': true, 'professor-found': true, 'professor-rescued': true });
    expect(state.ending).toBe('professor-home');
    expect(state.counters['rescues']).toBe(1);
    expect(nextScenario(campaign, harbor, state)).toEqual({ scenario: 'the-orders-archive', restBefore: true });

    // The third scenario (a generated one): the medallion still opens doors, and the campaign ends after it.
    state = continueCampaign(archive, state, { rest: true, seed: 'archive' }).state;
    expect(state.scenarioId).toBe('the-orders-archive');
    expect(state.history.map((h) => h.scenario)).toEqual(['the-missing-scholar', 'the-old-harbor']);
    expect(state.locationId).toBe('university-quad');
    expect(summarizeState(archive, state).scenariosCompleted).toBe(2);
    endScenario(archive, state, 'ledger-secured');
    expect(state.flags['order-names-known']).toBe(true);
    expect(nextScenario(campaign, archive, state)).toBeUndefined();
  });

  it('the ruts in the dark quad want a lantern for a second look', () => {
    const state = structuredClone(start(archive, { party: [{ archetype: 'fighter' }], seed: 'ruts' }).state);
    for (const m of state.party) m.inventory = m.inventory.filter((i) => i.item !== 'lantern');
    // fighter: spot 40; 45 is a partial: something cut the gravel, too dark to tell.
    let s = interact(archive, force(state, (r) => r === 45), 'wagon-ruts').state;
    expect(s.clues['wagon-ruts']).toBe('glimpsed');
    let ruts = locationView(archive, s).clues.find((c) => c.clue.id === 'wagon-ruts')!;
    expect([ruts.display, ruts.ready]).toEqual(['available', false]);
    expect(ruts.retryHint).toMatchObject({ en: expect.stringContaining("lantern") });
    s.party[0]!.inventory.push({ item: 'lantern', quantity: 1, equipped: false });
    s = interact(archive, force(s, low), 'wagon-ruts').state; // the look
    s = interact(archive, force(s, low), 'wagon-ruts').state; // the spot check itself
    expect(s.flags['knows-the-fire']).toBe(true);
  });

  it('a save from before campaigns loads as a one-scenario history', () => {
    const state = start(first, { party: [{ archetype: 'investigator' }], seed: 'old' }).state;
    const raw = JSON.parse(serializeState(state)) as Record<string, unknown>;
    delete raw['history'];
    expect(parseGameState(raw).history).toEqual([]);
  });

  it('the harbor is a failure when the tide comes first', () => {
    let state = continueCampaign(harbor, afterTheCellar('ritual-interrupted'), { rest: true, seed: 'tide' }).state;
    expect(() => interact(harbor, state, 'drowned-shrine')).toThrow(EngineError); // not here
    state = travel(harbor, force(state, noEvent), 'breakwater').state;
    state = interact(harbor, force(state, low), 'drowned-shrine').state;
    expect(state.flags['tide-known']).toBe(true);
    state = { ...state, minutes: 299 };
    state = travel(harbor, force(state, noEvent), 'fish-market').state;
    expect(state.ending).toBe('lost-to-the-sea');
    // A lost professor cannot name the archive: the campaign ends here.
    expect(nextScenario(campaign, harbor, state)).toBeUndefined();
  });
});
