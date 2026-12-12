import type { MapPlace } from '@rpg-engine/core';
import { describe, expect, it } from 'vitest';
import { routeLines } from './map-view';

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
