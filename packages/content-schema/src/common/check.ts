import * as z from 'zod';
import { Effects } from './effect.js';
import { Delta, Id, LocalizedAsset } from './ids.js';
import { LocalizedText } from './text.js';

/** A named shift of the target number, shown to the player in the breakdown. */
export const Modifier = z.strictObject({
  label: LocalizedText,
  value: Delta,
});
export type Modifier = z.infer<typeof Modifier>;

/** The five degrees of success of a d100 check. */
export const Degree = z.enum(['critical', 'success', 'partial', 'failure', 'fumble']);
export type Degree = z.infer<typeof Degree>;

/** What happens at one degree of success. */
export const Outcome = z.strictObject({
  text: LocalizedText.optional(),
  narration: LocalizedAsset.optional(),
  effects: Effects,
});
export type Outcome = z.infer<typeof Outcome>;

/** Which character rolls. `best` picks the highest skill in the party, the player may override. */
export const Roller = z.enum(['best', 'actor', 'choose']);

/**
 * A skill test. The engine adds modifiers from conditions, items, perks and
 * environment; the content lists only situation-specific ones. Missing
 * degrees fall back: critical -> success, partial -> failure, fumble -> failure.
 */
export const Check = z.strictObject({
  skill: Id,
  roller: Roller.default('best'),
  modifiers: z.array(Modifier).default([]),
  /** A passive check has no visible roll and no time cost; used for noticing. */
  passive: z.boolean().default(false),
  outcomes: z.strictObject({
    critical: Outcome.optional(),
    success: Outcome,
    partial: Outcome.optional(),
    failure: Outcome,
    fumble: Outcome.optional(),
  }),
});
export type Check = z.infer<typeof Check>;
