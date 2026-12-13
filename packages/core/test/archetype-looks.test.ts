import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadScenario, loadUniverse } from '@rpg-engine/content-schema/node';
import { archetypeLook, archetypePortraits, createContext, sheetBudget, start } from '../src/index.js';

// An archetype's looks: other faces of the same build, each with the name that goes with it.
const root = resolve(import.meta.dirname, '../../../content');
const universe = loadUniverse(resolve(root, 'universes/lovecraft')).data!;
const scenario = loadScenario(resolve(root, 'campaigns/missing-scholar/scenarios/the-missing-scholar'), universe).data!;
const ctx = createContext(universe, scenario);
const fighter = universe.archetypes.find((a) => a.id === 'fighter')!;
const other = fighter.looks[0]!.portrait;

describe('archetype looks', () => {
  it('offers the own portrait first and then the looks', () => {
    expect(archetypePortraits(fighter)).toEqual([fighter.portrait, other]);
  });

  it('gives the name and description that go with the face, the archetype`s for anything else', () => {
    expect(archetypeLook(fighter, other).name).toEqual(fighter.looks[0]!.name);
    expect(archetypeLook(fighter, fighter.portrait)).toEqual({ name: fighter.name, description: fighter.description });
    expect(archetypeLook(fighter, undefined).name).toEqual(fighter.name);
  });

  it('accepts a look on the sheet and refuses a face that is not the archetype`s', () => {
    expect(sheetBudget(universe, fighter, { portrait: other }).issues).toEqual([]);
    const issues = sheetBudget(universe, fighter, { portrait: 'images/portraits/portrait-mystic.png' }).issues;
    expect(issues.map((i) => i.kind)).toEqual(['portrait']);
  });

  it('starts the character with the picked face and its name', () => {
    const { state } = start(ctx, { party: [{ archetype: 'fighter', main: true, sheet: { portrait: other } }] });
    expect(state.party[0]!.portrait).toBe(other);
    expect(state.party[0]!.name).toEqual(fighter.looks[0]!.name);
  });
});
