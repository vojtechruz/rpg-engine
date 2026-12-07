import { describe, expect, it } from 'vitest';
import { parseLinks, plainLinks, validateUniverseLinks } from '../src/common/links.js';
import type { Universe } from '../src/universe/universe.js';

describe('links in texts', () => {
  it('splits a text into plain runs and links, with an optional label', () => {
    expect(parseLinks('{skill:library-use} +10, see {condition:sedated|sedated}.')).toEqual([
      { link: { kind: 'skill', id: 'library-use', label: undefined } },
      { text: ' +10, see ' },
      { link: { kind: 'condition', id: 'sedated', label: 'sedated' } },
      { text: '.' },
    ]);
  });

  it('leaves braces that are not a link of a known kind as text', () => {
    expect(parseLinks('a {note:x} b')).toEqual([{ text: 'a {note:x} b' }]);
  });

  it('turns links into names for plain text', () => {
    expect(plainLinks('{skill:spot} +5', (l) => (l.id === 'spot' ? 'Spot' : undefined))).toBe('Spot +5');
    expect(plainLinks('{skill:x|Searching} +5', () => undefined)).toBe('Searching +5');
  });

  it('reports links to unknown kinds and ids in entity descriptions', () => {
    const u = {
      attributes: [], skillGroups: [], resources: [], abilities: [], items: [], enemies: [], archetypes: [], perks: [],
      skills: [{ id: 'spot', name: 'Spot' }],
      conditions: [{ id: 'dazed', name: 'Dazed', description: { en: '{skill:spot} -10, {skill:nope}, {skil:spot}' } }],
    } as unknown as Universe;
    const issues = validateUniverseLinks(u);
    expect(issues.map((i) => [i.path, i.message])).toEqual([
      ['conditions[0].description', 'link {skill:nope} points to no skill'],
      ['conditions[0].description', 'unknown link kind "skil" in {skil:spot} (use condition, perk, skill, attribute, item, enemy)'],
    ]);
  });
});
