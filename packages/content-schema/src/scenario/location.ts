import * as z from 'zod';
import { Check } from '../common/check.js';
import { Condition } from '../common/condition.js';
import { Effects } from '../common/effect.js';
import { AssetPath, Id, LocalizedAsset, Minutes } from '../common/ids.js';
import { LocalizedText } from '../common/text.js';
import { Interaction } from './interaction.js';

/** Position on the location image, as fractions of width and height. */
export const ImagePosition = z.strictObject({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) });

/** Passive check deciding whether a clue is not noticed, glimpsed or noticed. */
export const Notice = z.strictObject({
  skill: Id,
  /** Modifier applied to the best skill; 0 means "anyone with the skill at 50 has even odds". */
  difficulty: z.number().int().default(0),
  /** Shown when the check fails by a little. */
  glimpsedText: LocalizedText.optional(),
});

/** An interactive hotspot in a location. */
export const Clue = z.strictObject({
  id: Id,
  label: LocalizedText,
  position: ImagePosition.optional(),
  /**
   * The clue seen close: a painting that takes the place of the location's while the clue is
   * open. Without it the location's painting is pushed in on `position`.
   */
  image: AssetPath.optional(),
  /**
   * The area of the location the clue lies in: it shows only after the party has stepped up to
   * that area, and its `position` is then a point of the area's view, not of the location's.
   */
  area: Id.optional(),
  /** When absent the clue is visible whenever the location is. */
  visibleIf: Condition.optional(),
  /** When absent the clue is always noticed. */
  notice: Notice.optional(),
  /** Marks an obstacle that must be passed to progress; the linter requires >= 2 options. */
  blocksProgress: z.boolean().default(false),
  repeatable: z.boolean().default(false),
  costMinutes: Minutes.default(0),
  interaction: Interaction,
});
export type Clue = z.infer<typeof Clue>;

/**
 * A part of a location the party can step up to (a desk, a bookcase): a view of its own with
 * its own clues, one level deep. Stepping up costs no time and leaves the location as it is.
 */
export const Area = z.strictObject({
  id: Id,
  label: LocalizedText,
  /** Where its mark lies on the location image. */
  position: ImagePosition.optional(),
  /** The area seen close. Without it the location's painting is pushed in on `position`. */
  image: AssetPath.optional(),
  /** What the party sees there, in place of the location's description. */
  description: LocalizedText.optional(),
  /** When absent the area is there whenever the location is. */
  visibleIf: Condition.optional(),
});
export type Area = z.infer<typeof Area>;

export const Exit = z.strictObject({
  to: Id,
  label: LocalizedText.optional(),
  costMinutes: Minutes.default(1),
  condition: Condition.optional(),
  /** Shown greyed out when the condition fails; the exit is hidden when absent. */
  lockedText: LocalizedText.optional(),
  /** Chance (percent) of a random event on this exit; defaults from the location kind. */
  eventChance: z.number().int().min(0).max(100).optional(),
});
export type Exit = z.infer<typeof Exit>;

/**
 * A place on the act map (kind `place`) or a room inside a place (kind `room`).
 * Rooms have a `parent`; moving between places is fast travel.
 */
export const Location = z.strictObject({
  id: Id,
  kind: z.enum(['place', 'room']).default('room'),
  parent: Id.optional(),
  name: LocalizedText,
  description: LocalizedText,
  image: AssetPath.optional(),
  /** Narrator line played on first entry. */
  narration: z.strictObject({ text: LocalizedText, audio: LocalizedAsset.optional() }).optional(),
  mapPosition: ImagePosition.optional(),
  /** Place only: when it appears on the act map. */
  discoveredIf: Condition.optional(),
  /** Effects applied on first entry. */
  onFirstEnter: Effects,
  /** Effects applied on every entry. */
  onEnter: Effects,
  /** Passive check on entry, e.g. ambush or sanity loss. */
  entryCheck: Check.optional(),
  exits: z.array(Exit).default([]),
  /** Parts of the location to step up to; a clue names the one it lies in by `area`. */
  areas: z.array(Area).default([]),
  clues: z.array(Clue).default([]),
});
export type Location = z.infer<typeof Location>;
