import type { MapPlace } from '@rpg-engine/core';
import { describe, expect, it } from 'vitest';
import type { TimedEvent } from '@rpg-engine/content-schema';
import { eventRows, routeLines } from './map-view';

const place = (id: string, x: number, y: number, current = false): MapPlace =>
  ({ location: { id, mapPosition: { x, y } }, current, visited: current }) as unknown as MapPlace;

describe('routeLines', () => {
  const places = [place('house', 0.2, 0.3, true), place('library', 0.5, 0.45), place('store', 0.45, 0.75)];

  it('draws a way from the party to every place it can reach', () => {
    expect(routeLines(places, () => true)).toEqual([
      { to: 'library', x1: 20, y1: 30, x2: 50, y2: 45 },
      { to: 'store', x1: 20, y1: 30, x2: 45, y2: 75 },
    ]);
  });

  it('leaves out a place with no way to it and draws nothing without the party on the map', () => {
    expect(routeLines(places, (p) => p.location.id !== 'store').map((r) => r.to)).toEqual(['library']);
    expect(routeLines(places.slice(1), () => true)).toEqual([]);
  });
});

describe('eventRows', () => {
  const event = (id: string, atMinute: number, named = true): TimedEvent =>
    ({ id, atMinute, effects: [], ...(named ? { name: { en: id } } : {}) }) as unknown as TimedEvent;
  const events = [event('fire', 480), event('ritual', 300, false), event('closes', 200), event('porter', 100)];
  const thresholds = { low: 60, critical: 30 };

  it('lists only the events the party knows by name, the coming ones first', () => {
    expect(eventRows(events, 150, thresholds).map((r) => [r.id, r.left, r.state])).toEqual([
      ['closes', 50, 'soon'],
      ['fire', 330, 'ahead'],
      ['porter', 0, 'passed'],
    ]);
  });

  it('marks an event near inside the critical threshold and passed at its minute', () => {
    expect(eventRows(events, 175, thresholds)[0]).toMatchObject({ id: 'closes', left: 25, state: 'near' });
    expect(eventRows(events, 200, thresholds).find((r) => r.id === 'closes')?.state).toBe('passed');
  });
});
