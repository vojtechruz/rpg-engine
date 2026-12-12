import { describe, expect, it } from 'vitest';
import { deadlineArc, durationText, handAngles, ringDash } from './game-shell';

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

describe('deadlineArc', () => {
  const round = 2 * Math.PI * 18;

  it('starts at the hour hand and covers the hours left', () => {
    const arc = deadlineArc(21 * 60, 180);
    expect(arc.start).toBe(270);
    expect(Number(arc.dash.split(' ')[0])).toBeCloseTo(round / 4, 1);
  });

  it('fills the ring for twelve hours or more and is empty at the deadline', () => {
    expect(Number(deadlineArc(8 * 60, 959).dash.split(' ')[0])).toBeCloseTo(round, 1);
    expect(Number(deadlineArc(8 * 60, 0).dash.split(' ')[0])).toBe(0);
  });
});

describe('durationText', () => {
  it('speaks in hours and minutes', () => {
    expect(durationText(400)).toBe('6 h 40 min');
    expect(durationText(120)).toBe('2 h');
    expect(durationText(35)).toBe('35 min');
    expect(durationText(0)).toBe('0 min');
  });
});

describe('ringDash', () => {
  const round = 2 * Math.PI * 15;

  it('fills the ring as the deadline nears and never past it', () => {
    expect(Number(ringDash(0).split(' ')[0])).toBe(0);
    expect(Number(ringDash(50).split(' ')[0])).toBeCloseTo(round / 2, 1);
    expect(Number(ringDash(140).split(' ')[0])).toBeCloseTo(round, 1);
  });
});
