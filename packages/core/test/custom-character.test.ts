import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadScenario, loadUniverse, type Universe } from '@rpg-engine/content-schema/node';
import { CUSTOM_ARCHETYPE, EngineError, createContext, customArchetype, sheetBudget, sheetItems, start } from '../src/index.js';
import { exampleUniverse } from './helpers.js';

// The custom character: a blank archetype from `settings.creation.custom`. The player picks a
// portrait and perks from the template's lists and buys items flagged `buyableAtStart`.
const root = resolve(import.meta.dirname, '../../../content');
const loaded = exampleUniverse();
const { custom: _shipped, ...creationWithout } = loaded.settings.creation;
/** The universe with no template of its own, whatever the content ships. */
const bare: Universe = { ...loaded, settings: { ...loaded.settings, creation: creationWithout } };
const prices: Record<string, number> = { revolver: 22, knife: 3, 'wool-coat': 9, bandage: 1 };
const universe: Universe = {
  ...loaded,
  items: loaded.items.map((i) => (prices[i.id] !== undefined ? { ...i, price: prices[i.id], buyableAtStart: true } : { ...i, buyableAtStart: false })),
  settings: {
    ...loaded.settings,
    money: { enabled: true, currency: '$' },
    creation: {
      ...loaded.settings.creation,
      custom: {
        name: 'Your own character',
        description: 'A blank sheet.',
        attributes: 45,
        skills: { spot: 30 },
        attributePoints: 40,
        skillPoints: 160,
        backgrounds: [],
        perks: ['bookworm', 'steady-hands'],
        perkPicks: 1,
        portraits: ['images/portraits/a.png', 'images/portraits/b.png'],
        money: 40,
        resources: {},
      },
    },
  },
};
const scenario = loadScenario(resolve(root, 'campaigns/missing-scholar/scenarios/the-missing-scholar'), loaded).data!;
const ctx = createContext(universe, scenario);
const custom = customArchetype(universe)!;
const done = { portrait: 'images/portraits/a.png', perks: ['bookworm'] };
const kinds = (sheet: Parameters<typeof sheetBudget>[2]) => sheetBudget(universe, custom, sheet).issues.map((i) => i.kind);

describe('custom character', () => {
  it('is a flat archetype the context knows; a universe without a template has none', () => {
    expect(ctx.archetypes.get(CUSTOM_ARCHETYPE)).toEqual(custom);
    expect(Object.values(custom.attributes).every((v) => v === 45)).toBe(true);
    expect(custom.skills).toEqual({ spot: 30 });
    expect(customArchetype(bare)).toBeUndefined();
    expect(createContext(bare, scenario).archetypes.has(CUSTOM_ARCHETYPE)).toBe(false);
  });

  it('spends the template points with no shift limit, only the ranges', () => {
    const b = sheetBudget(universe, custom, { ...done, attributes: { strength: 80 }, skills: { spot: 80 } });
    expect(b.issues).toEqual([]);
    expect(b.attributePointsLeft).toBe(40 - 35);
    expect(b.skillPointsLeft).toBe(160 - 50);
    expect(kinds({ ...done, attributes: { strength: 95 } })).toContain('attribute');
  });

  it('needs a portrait and its perk picks, and takes only the template ones', () => {
    expect(kinds({})).toEqual(['portrait', 'perk']);
    expect(kinds(done)).toEqual([]);
    expect(kinds({ ...done, portrait: 'images/portraits/zzz.png' })).toEqual(['portrait']);
    expect(kinds({ ...done, perks: ['hunter-of-men'] })).toContain('perk');
    expect(kinds({ ...done, perks: ['bookworm', 'steady-hands'] })).toEqual(['perk']);
    expect(sheetBudget(universe, custom, { portrait: done.portrait }).perkPicksLeft).toBe(1);
  });

  it('buys only flagged items within the money; a consumable or stackable one more than once', () => {
    const b = sheetBudget(universe, custom, { ...done, items: ['revolver', 'bandage', 'bandage'] });
    expect(b.issues).toEqual([]);
    expect(b.money).toBe(40);
    expect(b.moneyLeft).toBe(40 - 24);
    expect(kinds({ ...done, items: ['lantern'] })).toEqual(['item']); // not flagged
    expect(kinds({ ...done, items: ['knife', 'knife'] })).toEqual(['item']); // a weapon is bought once
    expect(kinds({ ...done, items: ['revolver', 'revolver'] })).toContain('money');
  });

  it('puts what it bought into the free slots: knife in the hand, revolver in the ranged slot, the coat on', () => {
    expect(sheetItems(custom, { items: ['knife', 'revolver', 'wool-coat', 'bandage', 'cartridges'] }, universe)).toEqual([
      { item: 'knife', equipped: true, quantity: 1 },
      { item: 'revolver', equipped: true, quantity: 1 },
      { item: 'wool-coat', equipped: true, quantity: 1 },
      { item: 'bandage', equipped: false, quantity: 1 },
      { item: 'cartridges', equipped: false, quantity: 12 }, // one purchase is a box of twelve
    ]);
  });

  it('starts a game with the picked portrait, perk and bought items; twice in one party', () => {
    const sheet = { ...done, name: 'Erik Holm', items: ['revolver', 'bandage', 'bandage'] };
    const { state } = start(ctx, { party: [{ archetype: CUSTOM_ARCHETYPE, main: true, sheet }, { archetype: CUSTOM_ARCHETYPE, sheet: { ...done, portrait: 'images/portraits/b.png' } }], seed: 's' });
    const erik = state.party[0]!;
    expect(erik.name).toBe('Erik Holm');
    expect(erik.archetype).toBe(CUSTOM_ARCHETYPE);
    expect(erik.portrait).toBe('images/portraits/a.png');
    expect(erik.perks).toEqual(['bookworm']);
    expect(erik.inventory).toEqual([
      { item: 'revolver', quantity: 1, equipped: true },
      { item: 'bandage', quantity: 2, equipped: false },
    ]);
    expect(state.party[1]!.portrait).toBe('images/portraits/b.png');
    expect(erik.money).toBe(40 - 24);
    expect(state.party[1]!.money).toBe(40);
  });

  it('refuses an unfinished custom character and an archetype with custom picks', () => {
    expect(() => start(ctx, { party: [{ archetype: CUSTOM_ARCHETYPE, main: true }], seed: 's' })).toThrow(EngineError);
    const investigator = ctx.archetypes.get('investigator')!;
    expect(sheetBudget(universe, investigator, { items: ['knife'] }).issues.map((i) => i.kind)).toEqual(['disabled']);
    expect(sheetBudget(universe, investigator).money).toBe(universe.archetypes.find((a) => a.id === 'investigator')!.money);
  });

  it('keeps the unspent money only where the universe has money', () => {
    const sheet = { ...done, items: ['knife'] };
    const without: Universe = { ...universe, settings: { ...universe.settings, money: { enabled: false, currency: '$' } } };
    const poor = start(createContext(without, scenario), { party: [{ archetype: CUSTOM_ARCHETYPE, main: true, sheet }], seed: 's' }).state.party[0]!;
    expect(poor.money).toBeUndefined();
    expect(poor.inventory.map((e) => e.item)).toEqual(['knife']);
    const rich: Universe = { ...universe, archetypes: universe.archetypes.map((a) => (a.id === 'fighter' ? { ...a, money: 12 } : a)) };
    const party = start(createContext(rich, scenario), { party: [{ archetype: CUSTOM_ARCHETYPE, main: true, sheet }, { archetype: 'fighter' }], seed: 's' }).state.party;
    expect(party.map((c) => c.money)).toEqual([37, 12]);
  });

  it("start refuses a party that breaks the campaign's rule", () => {
    const ctx = createContext(universe, scenario);
    const go = (partyRule: { mode: 'open' | 'archetypes' | 'fixed'; members: string[] }, party: Parameters<typeof start>[1]['party']) => () => start(ctx, { party, seed: 's', partyRule });
    const custom = { archetype: CUSTOM_ARCHETYPE, sheet: done };
    expect(go({ mode: 'open', members: ['fighter'] }, [{ archetype: 'fighter', main: true }, custom])).not.toThrow();
    expect(go({ mode: 'open', members: ['fighter'] }, [custom])).toThrow(/missing/);
    expect(go({ mode: 'open', members: ['fighter'] }, [{ archetype: 'fighter', sheet: { name: 'Bill' } }])).toThrow(/cannot be changed/);
    expect(go({ mode: 'open', members: [] }, [{ archetype: 'fighter' }, { archetype: 'fighter' }])).toThrow(/twice/);
    expect(go({ mode: 'archetypes', members: [] }, [custom])).toThrow(/no custom/);
    expect(go({ mode: 'archetypes', members: [] }, [{ archetype: 'fighter', sheet: { name: 'Bill' } }])).toThrow(/as written/);
    expect(go({ mode: 'archetypes', members: [] }, [{ archetype: 'fighter', sheet: {} }])).not.toThrow();
    expect(go({ mode: 'fixed', members: ['fighter'] }, [{ archetype: 'fighter' }, { archetype: 'mystic' }])).toThrow(/nobody else/);
    expect(go({ mode: 'fixed', members: ['fighter'] }, [{ archetype: 'fighter' }])).not.toThrow();
  });
});
