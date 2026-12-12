import { describe, expect, it } from 'vitest';
import { cropPosition, sceneChange } from './location-view';

describe('cropPosition', () => {
  it('centres the print on the clue', () => {
    expect(cropPosition(0.5, 0.5)).toBe('50% 50%');
  });

  it('stops at the edge of the painting', () => {
    expect(cropPosition(0, 1)).toBe('0% 100%');
    expect(cropPosition(0.1, 0.95)).toBe('0% 100%');
  });

  it('moves further than the clue does, because the print is magnified', () => {
    expect(cropPosition(0.75, 0.5)).toBe('86.4% 50%');
  });
});

describe('sceneChange', () => {
  const none = { turn: undefined, from: undefined, far: false } as const;

  it('dissolves from the room just left inside one place', () => {
    const c = sceneChange(none, { url: 'a.webp', place: 'house' }, { url: 'b.webp', place: 'house' });
    expect(c).toEqual({ turn: 'a', from: 'url("a.webp")', far: false });
    expect(sceneChange(c, { url: 'b.webp', place: 'house' }, { url: 'a.webp', place: 'house' }).turn).toBe('b');
  });

  it('comes out of the dark after a journey', () => {
    expect(sceneChange(none, { url: 'a.webp', place: 'house' }, { url: 'c.webp', place: 'store' })).toEqual({ turn: 'a', from: undefined, far: true });
  });

  it('leaves the painting alone when it is the same one', () => {
    expect(sceneChange(none, { url: 'a.webp', place: 'house' }, { url: 'a.webp', place: 'house' })).toBe(none);
  });
});
