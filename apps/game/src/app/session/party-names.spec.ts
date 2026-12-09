import { describe, expect, it } from 'vitest';
import { givenNames, misfits, randomName, type NameLists } from './party-names';

const names: NameLists = { given: { feminine: ['Ada', 'Ruth'], masculine: ['Amos'] }, family: ['Cole', 'Marsh'], portraits: { 'p/her.png': 'feminine', 'p/him.png': 'masculine' } };
const first = () => 0;

describe('party names', () => {
  it('draws first names from the portrait\'s group, or from all without one', () => {
    expect(givenNames(names, 'p/him.png')).toEqual(['Amos']);
    expect(givenNames(names, undefined)).toEqual(['Ada', 'Ruth', 'Amos']);
    expect(givenNames(names, 'p/other.png')).toHaveLength(3);
  });

  it('joins a surname and avoids names already in the party', () => {
    expect(randomName(names, 'p/her.png', [], first)).toBe('Ada Cole');
    expect(randomName(names, 'p/her.png', ['Ada Cole'], first)).toBe('Ada Marsh');
    expect(randomName(names, 'p/him.png', ['Amos Cole', 'Amos Marsh'], first)).toBe('Amos Cole');
    expect(randomName({ ...names, family: [] }, 'p/him.png', [], () => 0.99)).toBe('Amos');
    expect(randomName({ given: {}, family: [], portraits: {} }, undefined)).toBeUndefined();
  });

  it('a listed name follows the portrait, a typed one stays', () => {
    expect(misfits(names, 'Ada Cole', 'p/him.png')).toBe(true);
    expect(misfits(names, 'Ada Cole', 'p/her.png')).toBe(false);
    expect(misfits(names, 'Ada Cole', undefined)).toBe(false);
    expect(misfits(names, 'Ada of Arkham', 'p/him.png')).toBe(false);
    expect(misfits(names, 'Erik Holm', 'p/her.png')).toBe(false);
  });
});
