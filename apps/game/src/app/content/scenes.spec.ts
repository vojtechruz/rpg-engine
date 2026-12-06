import type { Scene } from '@rpg-engine/content-schema';
import { pickScene, resetScenePicks, scenePool, sceneUrl } from './scenes';

const pool: Scene[] = [
  { id: 'a', image: 'images/scenes/scene-title-a.webp', alt: 'a' },
  { id: 'b', image: 'images/scenes/scene-title-b.webp', alt: 'b' },
  { id: 'c', image: 'images/scenes/scene-title-c.webp', alt: 'c' },
];

describe('scene picks', () => {
  beforeEach(() => resetScenePicks());

  it('draws from the pool once per opening and keeps the pick afterwards', () => {
    expect(pickScene('u', 'title', pool, () => 0.5)?.id).toBe('b');
    expect(pickScene('u', 'title', pool, () => 0.99)?.id).toBe('b');
    // The same pick survives a reload of the content (new objects, same ids).
    expect(pickScene('u', 'title', structuredClone(pool), () => 0)?.id).toBe('b');
  });

  it('keeps separate picks per universe and per screen', () => {
    expect(pickScene('u', 'title', pool, () => 0)?.id).toBe('a');
    expect(pickScene('u', 'settings', pool, () => 0.99)?.id).toBe('c');
    expect(pickScene('v', 'title', pool, () => 0.99)?.id).toBe('c');
  });

  it('draws again when the kept pick left the pool, and nothing from an empty pool', () => {
    expect(pickScene('u', 'title', pool, () => 0.99)?.id).toBe('c');
    expect(pickScene('u', 'title', pool.slice(0, 2), () => 0)?.id).toBe('a');
    expect(pickScene('u', 'title', [])).toBeUndefined();
  });

  it('serves the title pool to the settings screen when the universe has no settings pool', () => {
    expect(scenePool({ title: pool, settings: [] }, 'settings')).toBe(pool);
    expect(scenePool({ title: pool, settings: [pool[0]!] }, 'settings')).toEqual([pool[0]]);
    expect(scenePool(undefined, 'title')).toEqual([]);
  });

  it('resolves the image under the universe folder', () => {
    expect(sceneUrl('universes/lovecraft', pool[0]!)).toBe('content/universes/lovecraft/images/scenes/scene-title-a.webp');
  });
});
