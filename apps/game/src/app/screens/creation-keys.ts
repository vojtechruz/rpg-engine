/** What a key means on the character creation screen (design bible 08). */
export type CreationKey =
  | { kind: 'step'; index: number }
  | { kind: 'slot'; index: number }
  | { kind: 'row'; index: number }
  | { kind: 'adjust'; by: 1 | -1 };

export interface CreationKeyState {
  /** How many step tabs the shown member has. */
  steps: number;
  /** How many slots the strip holds, the free one included, and which is shown. */
  slots: number;
  slot: number;
  /** A member is shown (an empty slot has nothing to step through). */
  shown: boolean;
  /** Rows of the Attributes or Skills step, and the one in focus (-1: none); 0 rows on other steps. */
  rows: number;
  row: number;
}

/**
 * Digits pick a step, Left and Right a slot (both wrap), Up and Down walk the rows of the
 * Attributes and Skills steps (they stop at the ends; the first press enters at the near end),
 * plus and minus change the row in focus. Anything else, or a key with nothing to act on, is
 * left to the browser.
 */
export function creationKey(key: string, s: CreationKeyState): CreationKey | undefined {
  if (/^[1-9]$/.test(key)) {
    const index = Number(key) - 1;
    return s.shown && index < s.steps ? { kind: 'step', index } : undefined;
  }
  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    if (s.slots < 2) return undefined;
    return { kind: 'slot', index: (Math.min(s.slot, s.slots - 1) + (key === 'ArrowRight' ? 1 : -1) + s.slots) % s.slots };
  }
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    if (s.rows === 0) return undefined;
    const down = key === 'ArrowDown';
    const index = s.row < 0 ? (down ? 0 : s.rows - 1) : Math.max(0, Math.min(s.rows - 1, s.row + (down ? 1 : -1)));
    return { kind: 'row', index };
  }
  if (key === '+' || key === '=' || key === '-') return s.rows > 0 && s.row >= 0 ? { kind: 'adjust', by: key === '-' ? -1 : 1 } : undefined;
  return undefined;
}
