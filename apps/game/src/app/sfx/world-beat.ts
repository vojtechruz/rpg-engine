import type { LogEntry } from '@rpg-engine/core';

/**
 * The sounds of what happened outside a fight, in the order it happened (design bible 11):
 * steps when the party moves, coins when a deal is struck, a note when a clue is resolved and
 * so written into the casebook. Each has its twin on the screen: the new place, the purses,
 * the clue's record.
 */
export function worldSounds(events: readonly LogEntry[]): string[] {
  const sounds: string[] = [];
  for (const e of events) {
    if (e.kind === 'move') sounds.push('steps');
    else if (e.kind === 'trade') sounds.push('coins');
    // Only the end of the work on a clue: what is glimpsed or noticed on the way in stays silent.
    else if (e.kind === 'clue' && e.state === 'resolved' && !sounds.includes('note')) sounds.push('note');
  }
  return sounds;
}
