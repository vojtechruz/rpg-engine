import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadScenario, loadUniverse, type Universe } from '@rpg-engine/content-schema/node';
import { EngineError, createContext, sheetBudget, sheetItems, start } from '../src/index.js';
import { exampleUniverse } from './helpers.js';

// Character creation: the archetype is the starting point, the universe's
// `settings.creation` says how far the player may move from it, and the core
// is the one place that decides whether a sheet is valid.
const root = resolve(import.meta.dirname, '../../../content');
const universe = exampleUniverse();
const scenario = loadScenario(resolve(root, 'campaigns/missing-scholar/scenarios/the-missing-scholar'), universe).data!;
const ctx = createContext(universe, scenario);
const investigator = ctx.archetypes.get('investigator')!;
const fighter = ctx.archetypes.get('fighter')!;

describe('sheetBudget', () => {
  it('an empty sheet is the archetype with the full budget', () => {
    const b = sheetBudget(universe, investigator);
    expect(b.issues).toEqual([]);
    expect(b.attributePointsLeft).toBe(universe.settings.creation.attributePoints);
    expect(b.skillPointsLeft).toBe(universe.settings.creation.skillPoints);
    expect(b.attributes).toEqual(investigator.attributes);
    expect(b.skills['spot']).toBe(55);
  });

  it('spends points above the archetype and refunds them below it', () => {
    const b = sheetBudget(universe, investigator, { attributes: { strength: 50, charisma: 45 }, skills: { occultism: 70, melee: 20 } });
    expect(b.issues).toEqual([]);
    expect(b.attributePointsLeft).toBe(10 - 10 + 5);
    expect(b.skillPointsLeft).toBe(40 - 10 + 10);
  });

  it('refuses values outside the range, too far from the archetype, over budget or unknown', () => {
    const kinds = (sheet: Parameters<typeof sheetBudget>[2]) => sheetBudget(universe, investigator, sheet).issues.map((i) => i.kind);
    expect(kinds({ attributes: { strength: 95 } })).toContain('attribute'); // range max 90
    expect(kinds({ attributes: { strength: 30 } })).toEqual([]); // 10 below the archetype's 40: within the shift of 15, refunded
    expect(kinds({ attributes: { strength: 20 } })).toContain('attribute'); // 20 below: past the shift
    expect(kinds({ skills: { melee: 60 } })).toContain('skill'); // shift 25 from 30
    expect(kinds({ skills: { spot: 80, occultism: 80 } })).toContain('points'); // 45 points on a budget of 40
    expect(kinds({ skills: { telepathy: 50 } })).toContain('skill');
    expect(kinds({ kit: 'jetpack' })).toContain('kit');
  });

  it('a skill without its own value follows the moved attribute', () => {
    const stripped = { ...investigator, skills: { ...investigator.skills } };
    delete stripped.skills['athletics']; // athletics derives from strength
    const before = sheetBudget(universe, stripped, {});
    const after = sheetBudget(universe, stripped, { attributes: { strength: 50 } });
    expect(before.baseSkills['athletics']).toBe(40);
    expect(after.baseSkills['athletics']).toBe(50);
    expect(after.skillPointsLeft).toBe(before.skillPointsLeft);
  });

  it('a universe with creation disabled accepts only the archetype as written, a name and a kit', () => {
    const strict: Universe = { ...universe, settings: { ...universe.settings, creation: { ...universe.settings.creation, enabled: false } } };
    expect(sheetBudget(strict, fighter, { name: 'Jonas', kit: 'service-revolver' }).issues).toEqual([]);
    expect(sheetBudget(strict, fighter, { skills: { melee: 65 } }).issues.map((i) => i.kind)).toEqual(['disabled']);
  });
});

describe('start with sheets', () => {
  it('builds the party from the sheets: name, values, kit', () => {
    const { state } = start(ctx, {
      party: [
        { archetype: 'investigator', main: true, sheet: { name: 'Nora', attributes: { strength: 45 }, skills: { occultism: 70 }, kit: 'quiet-hands' } },
        { archetype: 'fighter', sheet: { kit: 'service-revolver' } },
      ],
      seed: 'sheets',
    });
    const [nora, fighterChar] = state.party;
    expect(nora!.name).toBe('Nora');
    expect(nora!.attributes['strength']).toBe(45);
    expect(nora!.skills['occultism']).toBe(70);
    expect(nora!.inventory.map((e) => e.item)).toEqual(['knife', 'wool-coat', 'lockpick-set', 'lantern', 'bandage']);
    expect(nora!.inventory.find((e) => e.item === 'bandage')?.quantity).toBe(2);
    expect(fighterChar!.name).toEqual(fighter.name);
    expect(fighterChar!.inventory.map((e) => e.item)).toEqual(['revolver', 'cartridges', 'wool-coat', 'bandage']);
    expect(sheetItems(fighter)).toBe(fighter.items);
  });

  it('refuses an invalid sheet with the reasons', () => {
    expect(() => start(ctx, { party: [{ archetype: 'investigator', sheet: { skills: { spot: 85, occultism: 85 } } }], seed: 'bad' })).toThrow(EngineError);
    try {
      start(ctx, { party: [{ archetype: 'investigator', sheet: { attributes: { strength: 95 } } }], seed: 'bad' });
    } catch (err) {
      expect((err as EngineError).code).toBe('invalid-sheet');
      expect((err as EngineError).message).toContain('strength');
    }
  });
});
