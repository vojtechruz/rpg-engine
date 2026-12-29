import { describe, expect, it } from 'vitest';
import { casebook, createContext, locationImage, locationView, mapView, start } from '../src/index.js';
import { loadExample } from './helpers.js';

// A place can have other paintings for when it has changed (`imageVariants`): the first whose
// condition holds is shown, and every view hands the place out with that painting as `image`.
const loaded = loadExample();
const party = { party: [{ archetype: 'investigator' }], seed: 'variants' };
const startId = start(createContext(loaded.universe, loaded.scenario), party).state.locationId;
const scenario = {
  ...loaded.scenario,
  locations: loaded.scenario.locations.map((l) =>
    l.id === startId
      ? {
          ...l,
          image: 'images/full.webp',
          imageVariants: [
            { if: { all: [{ flag: 'one-down', value: true }, { flag: 'two-down', value: true }] }, image: 'images/empty.webp' },
            { if: { flag: 'one-down', value: true }, image: 'images/without-one.webp' },
          ],
        }
      : l,
  ),
};
const ctx = createContext(loaded.universe, scenario);

describe('location image variants', () => {
  it('shows the plain image while no condition holds', () => {
    const { state } = start(ctx, party);
    expect(locationView(ctx, state).location.image).toBe('images/full.webp');
  });

  it('shows the first variant whose condition holds, in every view of the place', () => {
    const { state } = start(ctx, party);
    state.flags['one-down'] = true;
    expect(locationImage(ctx, state, ctx.locations.get(startId)!)).toBe('images/without-one.webp');
    expect(locationView(ctx, state).location.image).toBe('images/without-one.webp');
    expect(casebook(ctx, state).places.find((p) => p.location.id === startId)?.location.image).toBe('images/without-one.webp');
    const onMap = mapView(ctx, state).find((p) => p.location.id === startId);
    if (onMap) expect(onMap.location.image).toBe('images/without-one.webp');
    state.flags['two-down'] = true;
    expect(locationView(ctx, state).location.image).toBe('images/empty.webp');
  });

  it('leaves the content untouched', () => {
    const { state } = start(ctx, party);
    state.flags['one-down'] = true;
    locationView(ctx, state);
    expect(ctx.locations.get(startId)!.image).toBe('images/full.webp');
  });
});
