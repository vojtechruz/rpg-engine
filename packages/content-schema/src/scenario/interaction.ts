import * as z from 'zod';
import { Check } from '../common/check.js';
import { Condition } from '../common/condition.js';
import { Effects } from '../common/effect.js';
import { Id, Minutes } from '../common/ids.js';
import { LocalizedText } from '../common/text.js';

/** One thing the player can choose to do. Has a check, or direct effects, or both. */
export const Option = z
  .strictObject({
    id: Id,
    label: LocalizedText,
    /** Short hint shown next to the label, e.g. "may damage contents". */
    hint: LocalizedText.optional(),
    condition: Condition.optional(),
    /** Shown greyed out with this text when the condition fails; hidden when absent. */
    unavailableText: LocalizedText.optional(),
    costMinutes: Minutes.default(0),
    check: Check.optional(),
    /** Effects applied when there is no check, or in addition to the check's outcome. */
    effects: Effects,
    /** Text shown when there is no check. */
    text: LocalizedText.optional(),
  })
  .refine((o) => o.check !== undefined || o.effects.length > 0 || o.text !== undefined, {
    message: 'an option needs a check, effects or text',
  });
export type Option = z.infer<typeof Option>;

/**
 * What happens when the player engages a clue, event or NPC.
 * Flat on purpose: nested flows are expressed through flags and revealed clues.
 */
export const Interaction = z.discriminatedUnion('type', [
  /** Flavor only, optionally with effects. */
  z.strictObject({ type: z.literal('describe'), text: LocalizedText, effects: Effects }),
  /** One skill check. */
  z.strictObject({ type: z.literal('check'), text: LocalizedText.optional(), check: Check }),
  /** A menu of options; the rule for blocking obstacles is checked by the linter. */
  z.strictObject({ type: z.literal('choice'), text: LocalizedText.optional(), options: z.array(Option).min(1) }),
  /** Opens a dialogue defined in the scenario. */
  z.strictObject({ type: z.literal('dialogue'), dialogue: Id }),
  /** Opens the trade with a merchant defined in the scenario. */
  z.strictObject({ type: z.literal('trade'), merchant: Id }),
  /** Starts a combat defined in the scenario. */
  z.strictObject({ type: z.literal('combat'), text: LocalizedText.optional(), combat: Id }),
]);
export type Interaction = z.infer<typeof Interaction>;
