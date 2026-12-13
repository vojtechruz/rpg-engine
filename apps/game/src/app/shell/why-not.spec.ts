import { describe, expect, it } from 'vitest';
import { shortfallLine } from './why-not';

const names = {
  items: [{ id: 'crowbar', name: { en: 'Crowbar', cs: 'Páčidlo' } }],
  skills: [{ id: 'lockpicking', name: { en: 'Lockpicking' } }],
  attributes: [{ id: 'strength', name: { en: 'Strength' } }],
  resources: [{ id: 'sanity', name: { en: 'Sanity' } }],
};
const money = (n: number) => `$ ${n}`;

describe('shortfallLine', () => {
  it('writes money with the currency sign', () => {
    expect(shortfallLine({ kind: 'money', need: 3, have: 1 }, names, money)).toEqual({ kind: 'money', need: '$ 3', have: '$ 1' });
  });

  it('names the missing item', () => {
    expect(shortfallLine({ kind: 'item', item: 'crowbar' }, names, money).name).toEqual({ en: 'Crowbar', cs: 'Páčidlo' });
  });

  it('names a skill, attribute or resource from its own list', () => {
    expect(shortfallLine({ kind: 'skill', id: 'lockpicking', need: 40, have: 25 }, names, money)).toEqual({ kind: 'skill', name: { en: 'Lockpicking' }, need: '40', have: '25' });
    expect(shortfallLine({ kind: 'resource', id: 'sanity', need: 2, have: 0 }, names, money).name).toEqual({ en: 'Sanity' });
    expect(shortfallLine({ kind: 'attribute', id: 'strength', need: 5, have: 4 }, names, money).name).toEqual({ en: 'Strength' });
  });

  it('falls back to the id for an entity the universe does not know', () => {
    expect(shortfallLine({ kind: 'item', item: 'ghost' }, names, money).name).toBe('ghost');
  });
});
