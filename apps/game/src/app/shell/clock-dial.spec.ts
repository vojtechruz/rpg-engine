import { describe, expect, it } from 'vitest';
import { handAngles } from './game-shell';

describe('handAngles', () => {
  it('puts the hands where a watch has them', () => {
    expect(handAngles(8 * 60)).toEqual({ hour: 240, minute: 2880 });
    expect(handAngles(8 * 60 + 15).minute % 360).toBe(90);
    expect(handAngles(15 * 60).hour % 360).toBe(90);
  });

  it('only grows with time, over midnight too', () => {
    expect(handAngles(1440 + 5).minute).toBeGreaterThan(handAngles(1440 - 5).minute);
    expect(handAngles(1440 + 5).hour).toBeGreaterThan(handAngles(1440 - 5).hour);
  });
});
