import * as z from 'zod';
import { Id, Minutes, ScriptArgs, ScriptId } from './ids.js';

/** Whose value a character-bound atom reads. */
export const Who = z.enum(['actor', 'party-best', 'party-any', 'party-all']);
export type Who = z.infer<typeof Who>;

const Range = {
  gte: z.number().int().optional(),
  lte: z.number().int().optional(),
  eq: z.number().int().optional(),
};

const SkillAtom = z.strictObject({ skill: Id, who: Who.default('party-best'), ...Range });
const AttributeAtom = z.strictObject({ attribute: Id, who: Who.default('party-best'), ...Range });
const ResourceAtom = z.strictObject({ resource: Id, who: Who.default('actor'), ...Range });
const CounterAtom = z.strictObject({ counter: Id, who: Who.default('party-any'), ...Range });
const FlagAtom = z.strictObject({ flag: Id, value: z.boolean().default(true) });
const ItemAtom = z.strictObject({ item: Id, who: z.enum(['actor', 'party']).default('party'), present: z.boolean().default(true) });
/** Money in the purse: the actor's own, or the whole party's together. Never true where the universe has no money. */
const MoneyAtom = z.strictObject({ money: z.enum(['actor', 'party']), ...Range });
const HasConditionAtom = z.strictObject({ hasCondition: Id, who: Who.default('actor') });
const PerkAtom = z.strictObject({ perk: Id, who: Who.default('party-any') });
/** Where a character comes from: the background picked at creation. */
const BackgroundAtom = z.strictObject({ background: Id, who: Who.default('party-any') });
const ClueAtom = z.strictObject({ clue: Id, state: z.enum(['glimpsed', 'noticed', 'resolved']).default('noticed') });
const TimeAtom = z.strictObject({ time: z.strictObject({ before: Minutes.optional(), after: Minutes.optional() }) });
const ActAtom = z.strictObject({ act: Id });
const ScriptAtom = z.strictObject({ script: ScriptId, args: ScriptArgs.optional() });

export type Condition =
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition }
  | z.infer<typeof SkillAtom>
  | z.infer<typeof AttributeAtom>
  | z.infer<typeof ResourceAtom>
  | z.infer<typeof CounterAtom>
  | z.infer<typeof FlagAtom>
  | z.infer<typeof ItemAtom>
  | z.infer<typeof MoneyAtom>
  | z.infer<typeof HasConditionAtom>
  | z.infer<typeof PerkAtom>
  | z.infer<typeof BackgroundAtom>
  | z.infer<typeof ClueAtom>
  | z.infer<typeof TimeAtom>
  | z.infer<typeof ActAtom>
  | z.infer<typeof ScriptAtom>;

/**
 * Declarative boolean expression evaluated by the engine against the game
 * state. Content never contains code; a `script` atom refers to a function
 * registered by the universe package.
 */
export const Condition: z.ZodType<Condition, unknown> = z.lazy(() =>
  z.union([
    z.strictObject({ all: z.array(Condition) }),
    z.strictObject({ any: z.array(Condition) }),
    z.strictObject({ not: Condition }),
    SkillAtom,
    AttributeAtom,
    ResourceAtom,
    CounterAtom,
    FlagAtom,
    ItemAtom,
    MoneyAtom,
    HasConditionAtom,
    PerkAtom,
    BackgroundAtom,
    ClueAtom,
    TimeAtom,
    ActAtom,
    ScriptAtom,
  ]),
);
