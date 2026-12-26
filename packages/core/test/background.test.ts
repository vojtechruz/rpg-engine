import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadScenario, loadUniverse } from '@rpg-engine/content-schema/node';
import { CUSTOM_ARCHETYPE, createContext, customArchetype, evaluate, isBuilt, presetPurchases, sheetBudget, sheetItems, start } from '../src/index.js';

// Backgrounds: one per built character. An archetype with a background is a sheet of the custom
// character filled in beforehand, held to the same budget (every shipped universe is built this way).
const root = resolve(import.meta.dirname, '../../../content');
const universe = loadUniverse(resolve(root, 'universes/gaslight')).data!;
const scenario = loadScenario(resolve(root, 'campaigns/river-stair/scenarios/new-file'), universe).data!;
const ctx = createContext(universe, scenario);
const custom = customArchetype(universe)!;
const template = universe.settings.creation.custom!;
const face = template.portraits[0]!;
const porter = universe.archetypes.find((a) => a.id === 'porter')!;
const kinds = (sheet: Parameters<typeof sheetBudget>[2]) => sheetBudget(universe, custom, sheet).issues.map((i) => i.kind);

describe('shipped archetypes with a background', () => {
  for (const dir of readdirSync(resolve(root, 'universes'))) {
    const u = loadUniverse(resolve(root, 'universes', dir)).data!;
    for (const a of u.archetypes.filter((x) => x.background !== undefined)) {
      it(`${dir}/${a.id} is a valid sheet of the custom character with every point spent`, () => {
        const b = sheetBudget(u, a);
        expect(b.issues).toEqual([]);
        expect([b.attributePointsLeft, b.skillPointsLeft]).toEqual([0, 0]);
        expect(b.moneyLeft).toBeGreaterThanOrEqual(0);
      });
    }
  }
});

describe('background', () => {
  it('a custom character must pick one of the template', () => {
    expect(kinds({ portrait: face })).toEqual(['background', 'perk']);
    expect(kinds({ portrait: face, background: 'nobody', perks: ['light-step', 'cool-head'] })).toEqual(['background']);
    expect(kinds({ portrait: face, background: 'street-child', perks: ['light-step', 'cool-head'] })).toEqual([]);
  });

  it('moves the starting values before the points are spent', () => {
    const b = sheetBudget(universe, custom, { portrait: face, background: 'street-child', perks: ['light-step', 'cool-head'] });
    expect(b.attributes['dexterity']).toBe(template.attributes + 10);
    expect(b.skills['locks']).toBe(template.skills['locks']! + 10);
    expect([b.attributePointsLeft, b.skillPointsLeft]).toEqual([template.attributePoints, template.skillPoints]);
    expect(b.perks).toEqual(['light-step', 'cool-head']);
  });

  it('brings perks, abilities, a resource maximum and items, and a perk may add money', () => {
    const sheet = { portrait: face, background: 'asylum-doctor', perks: ['cool-head', 'aunts-allowance'], items: ['revolver'] };
    const b = sheetBudget(universe, custom, sheet);
    expect(b.money).toBe(template.money + 5);
    const { state } = start(ctx, { party: [{ archetype: CUSTOM_ARCHETYPE, main: true, sheet }, { archetype: CUSTOM_ARCHETYPE, sheet: { portrait: template.portraits[1]!, background: 'street-child', perks: ['light-step', 'steady-hand'] } }], seed: 's' });
    const [doctor, urchin] = state.party;
    expect(doctor!.background).toBe('asylum-doctor');
    expect(doctor!.resources['composure']!.max).toBe(10 + 2 + 2);
    expect(doctor!.inventory.map((e) => e.item)).toEqual(['revolver', 'chloral']);
    expect(urchin!.abilities).toEqual(['vanish-in-crowd']);
    expect(urchin!.inventory).toEqual([{ item: 'lock-picks', quantity: 1, equipped: false }]);
    expect(evaluate(ctx, state, { background: 'street-child', who: 'party-any' }, {})).toBe(true);
    expect(evaluate(ctx, state, { background: 'street-child', who: 'actor' }, { actorId: doctor!.id })).toBe(false);
  });
});

describe('an archetype with a background', () => {
  it('plays as written with an empty sheet: its numbers, its picks, its kit and what the background brings', () => {
    expect(isBuilt(universe, porter)).toBe(true);
    const c = start(ctx, { party: [{ archetype: 'porter', main: true }], seed: 's' }).state.party[0]!;
    expect(c.attributes).toEqual(porter.attributes);
    expect(c.skills).toEqual(porter.skills);
    expect(c.background).toBe('colonial-nco');
    expect(c.perks).toEqual(['hard-to-kill', 'sergeants-stare']);
    expect(c.abilities).toEqual(['steady-aim']);
    expect(c.resources['health']!.max).toBe(12);
    expect(c.inventory).toEqual([
      { item: 'ulster-coat', quantity: 1, equipped: true },
      { item: 'revolver', quantity: 1, equipped: true },
      { item: 'cartridges', quantity: 12, equipped: false },
      { item: 'bandage', quantity: 2, equipped: false },
    ]);
    expect(c.money).toBe(template.money - 7);
  });

  it('may be changed by the same rules: another background, other perks, other purchases', () => {
    expect(presetPurchases(universe, porter)).toEqual(['ulster-coat', 'revolver', 'cartridges']);
    const sheet = { background: 'street-child', perks: ['light-step', 'cool-head'], items: ['sword-cane'] };
    const b = sheetBudget(universe, porter, sheet);
    expect(b.issues).toEqual([]); // every background moves the numbers by as much
    expect(b.moneyLeft).toBe(template.money - 3);
    expect(sheetItems(porter, sheet, universe).map((i) => i.item)).toEqual(['sword-cane', 'lock-picks']);
    expect(sheetBudget(universe, porter, { attributes: { vigour: 75 } }).issues.map((i) => i.kind)).toEqual(['points']);
    expect(sheetBudget(universe, porter, { perks: ['light-step'] }).issues.map((i) => i.kind)).toEqual(['perk']);
    expect(sheetBudget(universe, porter, { kit: 'quiet-work' }).issues.map((i) => i.kind)).toEqual(['kit']);
  });
});
