import { describe, expect, it } from 'vitest';
import { pickForUniverse, togglePick } from './party-pick';

describe('party pick', () => {
  it('adds an unpicked archetype at the end', () => {
    expect(togglePick(['a'], 'b', 4)).toEqual(['a', 'b']);
  });

  it('drops a picked one and keeps the order of the rest', () => {
    expect(togglePick(['a', 'b', 'c'], 'b', 4)).toEqual(['a', 'c']);
  });

  it('dropping the lead makes the next one the lead, nothing else is picked', () => {
    expect(togglePick(['a', 'b'], 'a', 4)).toEqual(['b']);
  });

  it('dropping the only one leaves the pick empty', () => {
    expect(togglePick(['a'], 'a', 4)).toEqual([]);
  });

  it('picking it again after dropping it all makes it the lead', () => {
    expect(togglePick(togglePick(['a'], 'a', 4), 'b', 4)).toEqual(['b']);
  });

  it('a full party takes no one more', () => {
    expect(togglePick(['a', 'b'], 'c', 2)).toEqual(['a', 'b']);
  });

  it('a full party can still drop one', () => {
    expect(togglePick(['a', 'b'], 'a', 2)).toEqual(['b']);
  });

  it('another universe keeps the picked archetypes it has, in order', () => {
    expect(pickForUniverse(['c', 'x', 'a'], ['a', 'b', 'c'], 4)).toEqual(['c', 'a']);
  });

  it('another universe without any of them picks its first two', () => {
    expect(pickForUniverse(['x', 'y'], ['a', 'b', 'c'], 4)).toEqual(['a', 'b']);
  });

  it('an empty pick entering a universe gets its first two', () => {
    expect(pickForUniverse([], ['a', 'b', 'c'], 4)).toEqual(['a', 'b']);
  });

  it('the first two never exceed the party size', () => {
    expect(pickForUniverse([], ['a', 'b', 'c'], 1)).toEqual(['a']);
  });
});
