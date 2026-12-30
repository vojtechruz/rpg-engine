import * as z from 'zod';
import { Delta, Id, LocalizedAsset, Minutes, ScriptArgs, ScriptId } from './ids.js';
import { LocalizedText } from './text.js';

/** Who an effect applies to. `actor` is the character performing the action. */
export const Target = z.enum(['actor', 'party', 'target']);
export type Target = z.infer<typeof Target>;

/**
 * A single state change. Effects are the only way content (and scripts)
 * change the game state, so every change is logged and replayable.
 */
export const Effect = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('setFlag'), flag: Id, value: z.boolean().default(true) }),
  z.strictObject({ type: z.literal('changeResource'), resource: Id, delta: Delta, who: Target.default('actor') }),
  z.strictObject({ type: z.literal('addItem'), item: Id, quantity: z.number().int().min(1).default(1), who: Target.default('actor') }),
  z.strictObject({ type: z.literal('removeItem'), item: Id, quantity: z.number().int().min(1).default(1), who: Target.default('party') }),
  /**
   * Money in or out of the purse. Gained money goes to the actor (`party`: the leader). Spent money comes from
   * the actor alone, or with `party` from the actor first and then the others; a purse never goes below zero,
   * so gate the spending with a `money` condition. Does nothing where the universe has no money.
   */
  z.strictObject({ type: z.literal('changeMoney'), delta: Delta, who: Target.default('actor') }),
  z.strictObject({ type: z.literal('addCondition'), condition: Id, who: Target.default('actor') }),
  z.strictObject({ type: z.literal('removeCondition'), condition: Id, who: Target.default('actor') }),
  z.strictObject({ type: z.literal('incrementCounter'), counter: Id, by: z.number().int().default(1), who: Target.default('actor') }),
  z.strictObject({ type: z.literal('passTime'), minutes: Minutes }),
  z.strictObject({ type: z.literal('revealClue'), clue: Id, state: z.enum(['glimpsed', 'noticed']).default('noticed') }),
  z.strictObject({ type: z.literal('resolveClue'), clue: Id }),
  z.strictObject({ type: z.literal('progressGoal'), goal: Id, amount: z.number().int().default(1) }),
  z.strictObject({ type: z.literal('moveTo'), location: Id }),
  z.strictObject({ type: z.literal('startCombat'), combat: Id }),
  /** Takes away what fallen enemies left in a location (the current one when not named): somebody cleaned up. */
  z.strictObject({ type: z.literal('clearRemains'), location: Id.optional() }),
  /**
   * What becomes of an enemy knocked out in a fight and lying in the room (`remains` is its id
   * there): bound it stays as a captive, killed it is a body, left it comes round and is gone
   * once the party leaves. The engine writes this into the options of "What to do with him".
   */
  z.strictObject({ type: z.literal('enemyFate'), remains: z.string().min(1), fate: z.enum(['bind', 'kill', 'leave']) }),
  z.strictObject({ type: z.literal('startDialogue'), dialogue: Id }),
  /** Opens a merchant's trade (`merchants/`). */
  z.strictObject({ type: z.literal('startTrade'), merchant: Id }),
  z.strictObject({ type: z.literal('narrate'), text: LocalizedText, audio: LocalizedAsset.optional() }),
  z.strictObject({ type: z.literal('endScenario'), ending: Id }),
  z.strictObject({ type: z.literal('script'), script: ScriptId, args: ScriptArgs.optional() }),
]);
export type Effect = z.infer<typeof Effect>;

export const Effects = z.array(Effect).default([]);
