import { describe, expect, it } from 'vitest';
import { creationKey, type CreationKeyState } from './creation-keys';

const base: CreationKeyState = { steps: 5, slots: 3, slot: 0, shown: true, rows: 0, row: -1 };

describe('character creation keys', () => {
  it('digits pick a step the member has, and nothing on an empty slot', () => {
    expect(creationKey('3', base)).toEqual({ kind: 'step', index: 2 });
    expect(creationKey('6', base)).toBeUndefined();
    expect(creationKey('6', { ...base, steps: 6 })).toEqual({ kind: 'step', index: 5 });
    expect(creationKey('1', { ...base, shown: false })).toBeUndefined();
    expect(creationKey('0', base)).toBeUndefined();
  });

  it('left and right walk the slots and wrap', () => {
    expect(creationKey('ArrowRight', base)).toEqual({ kind: 'slot', index: 1 });
    expect(creationKey('ArrowLeft', base)).toEqual({ kind: 'slot', index: 2 });
    expect(creationKey('ArrowRight', { ...base, slot: 2 })).toEqual({ kind: 'slot', index: 0 });
    expect(creationKey('ArrowRight', { ...base, slots: 1 })).toBeUndefined();
  });

  it('up and down walk the rows of a step that has them and stop at the ends', () => {
    const rows = { ...base, rows: 6 };
    expect(creationKey('ArrowDown', base)).toBeUndefined();
    expect(creationKey('ArrowDown', rows)).toEqual({ kind: 'row', index: 0 });
    expect(creationKey('ArrowUp', rows)).toEqual({ kind: 'row', index: 5 });
    expect(creationKey('ArrowDown', { ...rows, row: 2 })).toEqual({ kind: 'row', index: 3 });
    expect(creationKey('ArrowDown', { ...rows, row: 5 })).toEqual({ kind: 'row', index: 5 });
    expect(creationKey('ArrowUp', { ...rows, row: 0 })).toEqual({ kind: 'row', index: 0 });
  });

  it('plus and minus change the row in focus only', () => {
    const rows = { ...base, rows: 6 };
    expect(creationKey('+', rows)).toBeUndefined();
    expect(creationKey('+', { ...rows, row: 1 })).toEqual({ kind: 'adjust', by: 1 });
    expect(creationKey('=', { ...rows, row: 1 })).toEqual({ kind: 'adjust', by: 1 });
    expect(creationKey('-', { ...rows, row: 1 })).toEqual({ kind: 'adjust', by: -1 });
    expect(creationKey('a', rows)).toBeUndefined();
  });
});
