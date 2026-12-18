import * as z from 'zod';
import { Check } from '../common/check.js';
import { Modifier } from '../common/check.js';
import { Condition } from '../common/condition.js';
import { Effects } from '../common/effect.js';
import { AssetPath, Id, LocalizedAsset, Minutes } from '../common/ids.js';
import { LocalizedText } from '../common/text.js';
import { ImagePosition, Location } from './location.js';
import { RemainsClue } from '../universe/entities.js';

/** What an act needs. Counter goals are advanced by `progressGoal` effects. */
export const Goal = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('counter'), id: Id, label: LocalizedText, required: z.number().int().min(1), hidden: z.boolean().default(false) }),
  z.strictObject({ type: z.literal('flag'), id: Id, label: LocalizedText, flag: Id, hidden: z.boolean().default(false) }),
  z.strictObject({ type: z.literal('reach'), id: Id, label: LocalizedText, location: Id, hidden: z.boolean().default(false) }),
]);
export type Goal = z.infer<typeof Goal>;

export const Branch = z.strictObject({ condition: Condition.optional(), act: Id });

export const Act = z.strictObject({
  id: Id,
  name: LocalizedText,
  intro: z.strictObject({ text: LocalizedText, audio: LocalizedAsset.optional() }).optional(),
  /** Places available on the map during this act. Rooms follow their place. */
  locations: z.array(Id).min(1),
  /** Painting behind the node overlay of the map screen (design bible 03 `map`); without one the nodes sit on the plain surface. */
  map: AssetPath.optional(),
  /** All goals must be met to complete the act. */
  goals: z.array(Goal).min(1),
  /** Minutes from scenario start when the act fails if not complete; omit for no deadline. */
  deadlineMinute: Minutes.optional(),
  onDeadline: Effects,
  onComplete: Effects,
  /** First branch whose condition holds wins. Omit to end the scenario via `onComplete`. */
  next: z.array(Branch).default([]),
});
export type Act = z.infer<typeof Act>;

export const TimedEvent = z.strictObject({
  id: Id,
  atMinute: Minutes,
  /**
   * What the party knows the event as ("The library closes"). A named event is listed on the
   * map with its hour and the time left; one without a name stays a surprise and is not listed.
   */
  name: LocalizedText.optional(),
  condition: Condition.optional(),
  text: LocalizedText.optional(),
  narration: LocalizedAsset.optional(),
  effects: Effects,
});
export type TimedEvent = z.infer<typeof TimedEvent>;

export const Ending = z.strictObject({
  id: Id,
  outcome: z.enum(['success', 'partial', 'failure']),
  title: LocalizedText,
  text: LocalizedText,
  image: AssetPath.optional(),
  narration: LocalizedAsset.optional(),
  /** Campaign-level effects: flags carried to the next scenario, traumas, rewards. */
  effects: Effects,
});
export type Ending = z.infer<typeof Ending>;

export const DialogueOption = z.strictObject({
  label: LocalizedText,
  condition: Condition.optional(),
  /** Shown under the greyed option when the condition fails. Without it the game names what is missing if it can. */
  unavailableText: LocalizedText.optional(),
  check: Check.optional(),
  effects: Effects,
  /** Next node; `end` closes the dialogue. On a check, success goes to `next`, failure to `nextOnFailure`. */
  next: z.union([Id, z.literal('end')]).default('end'),
  nextOnFailure: z.union([Id, z.literal('end')]).optional(),
});

export const DialogueNode = z.strictObject({
  id: Id,
  speaker: LocalizedText.optional(),
  text: LocalizedText,
  audio: LocalizedAsset.optional(),
  effects: Effects,
  options: z.array(DialogueOption).default([]),
});

export const Dialogue = z.strictObject({
  id: Id,
  npc: z.strictObject({ name: LocalizedText, portrait: AssetPath.optional() }),
  start: Id,
  nodes: z.array(DialogueNode).min(1),
});
export type Dialogue = z.infer<typeof Dialogue>;

export const Combat = z.strictObject({
  id: Id,
  intro: LocalizedText.optional(),
  enemies: z
    .array(
      z.strictObject({
        enemy: Id,
        count: z.number().int().min(1).default(1),
        /**
         * What this fight adds to the remains of these enemies: where they lie on the room's
         * painting, and clues only they carry (a letter in this one's pocket). `none` leaves
         * nothing behind (the body falls into the sea).
         */
        remains: z.strictObject({ position: ImagePosition.optional(), clues: z.array(RemainsClue).default([]), none: z.boolean().default(false) }).optional(),
      }),
    )
    .min(1),
  /** Mandatory fights cannot be fled. */
  mandatory: z.boolean().default(false),
  /** Modifiers that apply to every check in this fight (darkness, cramped space). */
  environment: z.array(Modifier).default([]),
  /** Each round costs this many minutes. */
  minutesPerRound: Minutes.default(1),
  onVictory: Effects,
  onDefeat: Effects,
  onFlee: Effects,
});
export type Combat = z.infer<typeof Combat>;

export const StartTime = z.strictObject({
  day: z.number().int().min(1).default(1),
  hour: z.number().int().min(0).max(23),
  minute: z.number().int().min(0).max(59).default(0),
});

/** The `scenario.yaml` file. Locations, dialogues and combats may live in sibling files. */
export const ScenarioManifest = z.strictObject({
  id: Id,
  universe: Id,
  name: LocalizedText,
  summary: LocalizedText,
  cover: AssetPath.optional(),
  startsAt: StartTime,
  startLocation: Id,
  partySize: z.strictObject({ min: z.number().int().min(1).default(1), max: z.number().int().min(1).max(4).default(4) }).prefault({}),
  acts: z.array(Act).min(1),
  timedEvents: z.array(TimedEvent).default([]),
  endings: z.array(Ending).min(1),
  /** Random-event deck overrides: extra event ids from the universe to include, or exclude. */
  events: z.strictObject({ include: z.array(Id).default([]), exclude: z.array(Id).default([]) }).prefault({}),
});
export type ScenarioManifest = z.infer<typeof ScenarioManifest>;

export const Scenario = ScenarioManifest.extend({
  locations: z.array(Location).min(1),
  dialogues: z.array(Dialogue).default([]),
  combats: z.array(Combat).default([]),
});
export type Scenario = z.infer<typeof Scenario>;
