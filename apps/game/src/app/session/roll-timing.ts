/** How many positions the needle of a check takes before it rests, and how long each lasts. */
export const ROLL_STEPS = 10;
export const ROLL_STEP_MS = 70;
/** How long a check's roll plays; the log and the narrator wait this long for it (design bible 06). */
export const ROLL_MS = ROLL_STEPS * ROLL_STEP_MS;

/** False under reduced motion: the needle stands on the roll at once and nothing waits. */
export function rollPlays(): boolean {
  return typeof matchMedia !== 'function' || !matchMedia('(prefers-reduced-motion: reduce)').matches;
}
