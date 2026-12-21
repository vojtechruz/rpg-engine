import { describe, expect, it } from 'vitest';
import type { LogEntry } from '@rpg-engine/core';
import { SHARED_SOUNDS, soundFiles } from './sfx.service';
import { worldSounds } from './world-beat';

describe('worldSounds', () => {
  it('tells a move, a deal and a resolved clue, in the order they happened', () => {
    const events = [
      { t: 0, kind: 'move', location: 'pawnshop' },
      { t: 0, kind: 'clue', clue: 'the-grille', state: 'resolved' },
      { t: 0, kind: 'trade', merchant: 'pawnbroker', bought: [], sold: [], paid: 2 },
    ] as LogEntry[];
    expect(worldSounds(events)).toEqual(['steps', 'note', 'coins']);
  });

  it('stays silent for clues only glimpsed or noticed, and writes one note for several', () => {
    const seen = [
      { t: 0, kind: 'clue', clue: 'a', state: 'glimpsed' },
      { t: 0, kind: 'clue', clue: 'b', state: 'noticed' },
    ] as LogEntry[];
    expect(worldSounds(seen)).toEqual([]);
    const two = [
      { t: 0, kind: 'clue', clue: 'a', state: 'resolved' },
      { t: 0, kind: 'clue', clue: 'b', state: 'resolved' },
    ] as LogEntry[];
    expect(worldSounds(two)).toEqual(['note']);
  });

  it('has shared files for every key, and a universe may replace them', () => {
    for (const key of ['steps', 'coins', 'note', 'page']) expect(SHARED_SOUNDS[key]?.length).toBe(2);
    expect(soundFiles('steps', 'universes/drift', { steps: ['audio/sfx/steps-1.mp3'] })).toEqual(['content/universes/drift/audio/sfx/steps-1.mp3']);
  });
});
