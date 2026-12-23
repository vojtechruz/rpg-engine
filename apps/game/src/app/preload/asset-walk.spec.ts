import { describe, expect, it } from 'vitest';
import type { Scenario, Universe } from '@rpg-engine/content-schema';
import { mediaIn, needsOf } from './asset-walk';

describe('mediaIn', () => {
  it('finds pictures and sounds wherever the content names them', () => {
    const place = { image: 'images/a.webp', name: { cs: 'Sál', en: 'Hall' }, clues: [{ image: 'images/clue.webp', outcomes: { success: { narration: 'audio/cs/x.mp3' } } }] };
    expect([...mediaIn(place, 'cs')]).toEqual(['images/a.webp', 'images/clue.webp', 'audio/cs/x.mp3']);
  });

  it('takes recordings only in the language played', () => {
    expect([...mediaIn({ narration: 'audio/cs/x.mp3' }, 'en')]).toEqual([]);
    expect([...mediaIn({ audio: { cs: 'audio/cs/x.mp3', en: 'audio/en/x.mp3' } }, 'en')]).toEqual(['audio/en/x.mp3']);
    // A sound that is nobody's speech has no language.
    expect([...mediaIn({ sounds: { reload: ['audio/sfx/reload-1.mp3'] } }, 'en')]).toEqual(['audio/sfx/reload-1.mp3']);
  });
});

describe('needsOf', () => {
  const scenario = {
    acts: [{ id: 'act-1', intro: { text: { cs: 'x' }, audio: 'audio/cs/intro.mp3' } }],
    locations: [
      { id: 'room', image: 'images/room.webp', exits: [{ to: 'yard' }], clues: [{ id: 'c', image: 'images/c.webp', interaction: { type: 'dialogue', dialogue: 'clerk' } }, { id: 'd', interaction: { type: 'combat', combat: 'brawl' } }] },
      { id: 'yard', image: 'images/yard.webp', clues: [{ id: 'e', image: 'images/e.webp', interaction: { type: 'dialogue', dialogue: 'far' } }] },
    ],
    dialogues: [{ id: 'clerk', portrait: 'images/clerk.png', nodes: [{ options: [{ trade: 'shop' }] }] }, { id: 'far', portrait: 'images/far.png' }],
    merchants: [{ id: 'shop', portrait: 'images/shop.png' }],
    combats: [{ id: 'brawl', enemies: [{ enemy: 'thug', count: 2 }] }],
  } as unknown as Scenario;
  const universe = { enemies: [{ id: 'thug', image: 'images/enemies/thug.png' }, { id: 'other', image: 'images/enemies/other.png' }] } as unknown as Universe;

  it('orders what a place needs: the first screen, the place, its neighbours', () => {
    const needs = needsOf(scenario, universe, 's', 'u', 'room', 'cs');
    expect(needs.first).toEqual(['content/s/images/room.webp', 'content/s/audio/cs/intro.mp3']);
    // The painting is not asked for twice; the clerk leads to the shop, the fight to its enemy.
    expect(needs.here).toEqual(['content/s/images/c.webp', 'content/s/images/clerk.png', 'content/s/images/shop.png', 'content/u/images/enemies/thug.png']);
    // A neighbour gives its painting and clues, not the people met there.
    expect(needs.near).toEqual(['content/s/images/yard.webp', 'content/s/images/e.webp']);
  });

  it('needs nothing for a place the scenario does not have', () => {
    expect(needsOf(scenario, universe, 's', 'u', 'nowhere', 'cs')).toEqual({ first: [], here: [], near: [] });
  });
});
