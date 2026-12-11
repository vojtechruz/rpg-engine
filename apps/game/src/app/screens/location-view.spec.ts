import { describe, expect, it } from 'vitest';
import { cropPosition } from './location-view';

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
