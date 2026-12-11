import { describe, expect, it } from 'vitest';
import { spinValues } from './check-roll';

describe('spinValues', () => {
  it('ends on the roll and stays on the faces of a d100', () => {
    let n = 0;
    const random = () => ((n += 0.37) % 1);
    for (const roll of [1, 20, 77, 100]) {
      const values = spinValues(roll, 10, random);
      expect(values).toHaveLength(10);
      expect(values.at(-1)).toBe(roll);
      expect(values.every((v) => Number.isInteger(v) && v >= 1 && v <= 100)).toBe(true);
    }
  });

  it('swings less as it settles', () => {
    const far = spinValues(50, 10, () => 1);
    expect(Math.abs(far[0]! - 50)).toBeGreaterThan(Math.abs(far[8]! - 50));
  });
});
