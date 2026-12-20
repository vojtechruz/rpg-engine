import { describe, expect, it } from 'vitest';
import type { LogEntry } from '@rpg-engine/core';
import { combatBeat } from './combat-beat';
import { nextTake, soundFiles } from './sfx.service';

const attack = (attacker: string, target: string, damage: number, sound?: string): LogEntry =>
  ({ t: 0, kind: 'attack', attacker, target, weapon: { en: 'x' }, breakdown: [], chance: 40, roll: 50, degree: damage > 0 ? 'success' : 'failure', damage, resource: 'health', ...(sound ? { sound } : {}) }) as LogEntry;

describe('combatBeat', () => {
  it('gives a hit and a miss their own motion and sound', () => {
    expect(combatBeat([attack('cultist-1', 'investigator', 3, 'blunt')])).toEqual({
      motion: { investigator: 'hit', 'cultist-1': 'lunge' },
      sounds: ['blunt-hit'],
    });
    // A miss is seen and heard too: the one missed sways aside and the weapon sounds in the air.
    expect(combatBeat([attack('cultist-1', 'investigator', 0, 'firearm')])).toEqual({
      motion: { investigator: 'dodge', 'cultist-1': 'lunge' },
      sounds: ['firearm-miss'],
    });
  });

  it('tells the fall and the reload, in the order they happened', () => {
    const events = [
      attack('investigator', 'cultist-1', 4, 'firearm'),
      { t: 0, kind: 'combat', phase: 'enemy-down', who: 'cultist-1' },
      { t: 0, kind: 'combat', phase: 'reload', who: 'cultist-2' },
      attack('hound-1', 'investigator', 0, 'creature'),
      attack('hound-2', 'investigator', 2, 'creature'),
      { t: 0, kind: 'down', who: 'investigator', resource: 'health' },
    ] as LogEntry[];
    const beat = combatBeat(events);
    expect(beat.sounds).toEqual(['firearm-hit', 'fall', 'reload', 'creature-miss', 'creature-hit', 'fall']);
    // Missed and then hit in one action: the hit is what shows.
    expect(beat.motion['investigator']).toBe('hit');
  });

  it('lets a machine fall with its own sound', () => {
    const events = [{ t: 0, kind: 'combat', phase: 'enemy-down', who: 'drone-1', fall: 'machine' }] as LogEntry[];
    expect(combatBeat(events).sounds).toEqual(['fall-machine']);
    expect(soundFiles('fall-machine', undefined, undefined)).toEqual(['sfx/fall-machine-1.mp3']);
    expect(soundFiles('voice-hit', undefined, undefined)).toEqual(['sfx/voice-hit-1.mp3', 'sfx/voice-hit-2.mp3']);
  });

  it('plays an attack from an older save, which names no family, as a blade', () => {
    expect(combatBeat([attack('a', 'b', 1)]).sounds).toEqual(['blade-hit']);
  });
});

describe('sound files', () => {
  it("takes the universe's own files for a key before the shared ones", () => {
    expect(soundFiles('reload', 'universes/drift', { reload: ['audio/sfx/reload-1.mp3'] })).toEqual(['content/universes/drift/audio/sfx/reload-1.mp3']);
    expect(soundFiles('reload', 'universes/drift', undefined)).toEqual(['sfx/reload-1.mp3']);
    expect(soundFiles('blunt-hit', 'universes/drift', { reload: ['x.mp3'] })).toEqual(['sfx/blunt-hit-1.mp3', 'sfx/blunt-hit-2.mp3']);
    expect(soundFiles('nothing', undefined, undefined)).toEqual([]);
  });

  it('does not play the same take twice in a row', () => {
    for (const r of [0, 0.3, 0.6, 0.99]) {
      expect(nextTake(2, 0, r)).toBe(1);
      expect(nextTake(2, 1, r)).toBe(0);
      expect(nextTake(3, 1, r)).not.toBe(1);
    }
    expect(nextTake(1, 0, 0.5)).toBe(0);
  });
});
