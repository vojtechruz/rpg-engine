import type { LogEntry } from '@rpg-engine/core';

/** What a participant of a fight did or suffered in the last action. */
export type BeatMotion = 'hit' | 'dodge' | 'lunge';

export interface CombatBeat {
  /** By participant id: one that was hit shakes, one that was missed sways aside, one that struck leans in. */
  motion: Record<string, BeatMotion>;
  /** Keys of the sounds to play, in the order things happened (design bible 11). */
  sounds: string[];
}

/**
 * What an action's log entries mean for the eye and the ear (design bible 09 motion, 11 effects).
 * An attack sounds by its family and by whether it did damage; a miss has a sound and a motion
 * of its own, so that an attack that did nothing is still seen and heard to have happened.
 */
export function combatBeat(events: readonly LogEntry[]): CombatBeat {
  const motion: Record<string, BeatMotion> = {};
  const sounds: string[] = [];
  for (const e of events) {
    if (e.kind === 'attack') {
      const hit = e.damage > 0;
      // Being hit outranks everything else that happened to the same participant in the action.
      if (hit) motion[e.target] = 'hit';
      else motion[e.target] ??= 'dodge';
      motion[e.attacker] ??= 'lunge';
      sounds.push(`${e.sound ?? 'blade'}-${hit ? 'hit' : 'miss'}`);
    } else if (e.kind === 'combat' && (e.phase === 'enemy-down' || e.phase === 'enemy-out')) {
      // A machine does not drop like a body: its fall has a key of its own.
      sounds.push(e.fall ? `fall-${e.fall}` : 'fall');
    } else if (e.kind === 'down') {
      sounds.push('fall');
    } else if (e.kind === 'combat' && e.phase === 'reload') {
      sounds.push('reload');
    }
  }
  return { motion, sounds };
}
