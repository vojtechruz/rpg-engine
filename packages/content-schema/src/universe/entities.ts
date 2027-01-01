import * as z from 'zod';
import { Condition } from '../common/condition.js';
import { Effects } from '../common/effect.js';
import { AssetPath, Delta, Id, Percent, ScriptId } from '../common/ids.js';
import { LocalizedText } from '../common/text.js';
import { Clue, ImagePosition } from '../scenario/location.js';
import { Minutes } from '../common/ids.js';

const Named = {
  id: Id,
  name: LocalizedText,
  description: LocalizedText.optional(),
};

/** Base value a character has, e.g. Strength or Will. */
export const Attribute = z.strictObject({
  ...Named,
  abbreviation: z.string().max(4).optional(),
  /** Icon tile, relative to the universe folder (design bible 03 `icon_attribute`). */
  icon: AssetPath.optional(),
  /** The ability at work, shown on character creation's stage while its row is in focus (design bible 03 `ability_scene`). */
  scene: AssetPath.optional(),
});
export type Attribute = z.infer<typeof Attribute>;

/** A tested value 0..100. `group` is only for display (Investigation, Combat...). */
export const Skill = z.strictObject({
  ...Named,
  group: Id,
  /** Attribute the starting value is derived from when an archetype does not set the skill. */
  baseAttribute: Id.optional(),
  /** Skills that cannot grow by use (e.g. derived or story skills). */
  growsByUse: z.boolean().default(true),
  /** Icon tile, relative to the universe folder (design bible 03 `icon_skill`). */
  icon: AssetPath.optional(),
  /** The ability at work, shown on character creation's stage while its row is in focus (design bible 03 `ability_scene`). */
  scene: AssetPath.optional(),
});
export type Skill = z.infer<typeof Skill>;

export const SkillGroup = z.strictObject({ ...Named, order: z.number().int().default(0) });
export type SkillGroup = z.infer<typeof SkillGroup>;

/** A consumable value such as health or sanity. */
export const Resource = z.strictObject({
  ...Named,
  defaultMax: z.number().int().min(1),
  /** What happens when it reaches zero. `defeat` triggers the soft-defeat rules. */
  onDepleted: z.enum(['defeat', 'death', 'nothing']).default('defeat'),
  /** Trauma condition applied on defeat caused by this resource. */
  traumaCondition: Id.optional(),
  /** Display order. */
  order: z.number().int().default(0),
});
export type Resource = z.infer<typeof Resource>;

/** Modifier granted by a condition, perk or item. `skill: all` applies to every check. */
export const PassiveModifier = z.strictObject({
  skill: z.union([Id, z.literal('all')]),
  value: Delta,
  /** Optional extra condition, e.g. only against certain enemies (via counter or flag). */
  when: Condition.optional(),
});
export type PassiveModifier = z.infer<typeof PassiveModifier>;

/** A temporary or permanent state of a character: wounded, shaken, a trauma. */
export const StatusCondition = z.strictObject({
  ...Named,
  kind: z.enum(['condition', 'trauma']).default('condition'),
  duration: z.enum(['scene', 'rest', 'scenario', 'permanent']).default('rest'),
  /** Icon tile, relative to the universe folder (design bible 03 `icon_status`). */
  icon: AssetPath.optional(),
  modifiers: z.array(PassiveModifier).default([]),
  /** Permanent change to a resource maximum, typical for traumas. */
  resourceMaxDelta: z.array(z.strictObject({ resource: Id, delta: Delta })).default([]),
});
export type StatusCondition = z.infer<typeof StatusCondition>;

/** An active action a character can take (spell, special attack). */
export const Ability = z.strictObject({
  ...Named,
  cost: z.array(z.strictObject({ resource: Id, amount: z.number().int().min(0) })).default([]),
  /** Usable in combat, outside combat, or both. */
  usableIn: z.enum(['combat', 'exploration', 'both']).default('both'),
  effects: Effects,
  script: ScriptId.optional(),
});
export type Ability = z.infer<typeof Ability>;

/** Permanent advantage gained when `requirement` becomes true. */
export const Perk = z.strictObject({
  ...Named,
  /** What earns the perk in play; without one it comes only from an archetype or a pick at creation, and the sheet never lists it as locked. */
  requirement: Condition.optional(),
  /** Who has it and why, in the narrator's voice; `description` says what it does. */
  flavor: LocalizedText.optional(),
  /**
   * The perk at work: a small crop of it stands on the perk's card in character creation and
   * the whole picture on the stage while the card is in focus. A perk has no icon: a habit is
   * hard to say in one ornament, the scene says it (design bible 03 `perk_scene`).
   */
  scene: AssetPath.optional(),
  modifiers: z.array(PassiveModifier).default([]),
  grantsAbilities: z.array(Id).default([]),
  /** Change to a resource maximum for as long as the character has the perk. */
  resourceMaxDelta: z.array(z.strictObject({ resource: Id, delta: Delta })).default([]),
  /** Money added to what a character built at creation may spend; nothing when earned in play. */
  startingMoney: z.number().int().min(0).default(0),
  effects: Effects,
  /** Hidden perks are not listed as locked in the character sheet. */
  hidden: z.boolean().default(false),
});
export type Perk = z.infer<typeof Perk>;

/**
 * What an attack sounds like (design bible 11, combat effects): the family of sounds a weapon or
 * an enemy's attack plays on a hit and on a miss. A new weapon joins a family; it needs no sound
 * of its own.
 */
export const SOUND_GROUPS = ['blade', 'blunt', 'unarmed', 'firearm', 'energy', 'creature', 'voice'] as const;
export const SoundGroup = z.enum(SOUND_GROUPS);
export type SoundGroup = z.infer<typeof SoundGroup>;

/**
 * What an enemy sounds like going down (design bible 11): a `body` drops, a `machine` clatters
 * and dies. A party member always falls as a body.
 */
export const FALL_SOUNDS = ['body', 'machine'] as const;
export const FallSound = z.enum(FALL_SOUNDS);
export type FallSound = z.infer<typeof FallSound>;

/** What an item is: decides where it is worn, how it is used, and which merchant takes it. */
export const ITEM_KINDS = ['weapon', 'armor', 'ammo', 'consumable', 'tool', 'clue', 'misc'] as const;
export const ItemKind = z.enum(ITEM_KINDS);
export type ItemKind = z.infer<typeof ItemKind>;

export const Item = z.strictObject({
  ...Named,
  kind: ItemKind.default('misc'),
  image: AssetPath.optional(),
  /** The item in use, shown on the character sheet's stage while its tile is picked (design bible 03 `item_scene`). */
  scene: AssetPath.optional(),
  stackable: z.boolean().default(false),
  /**
   * How many pieces one purchase in the starting shop gives (a box of cartridges, a bundle of
   * arrows); `price` is for the pack, `weight` for one piece. Needs `stackable`.
   */
  packOf: z.number().int().min(1).default(1),
  /** Weight in the universe's `settings.carry.unit`; counts only when carrying is enabled. */
  weight: z.number().min(0).default(0),
  weapon: z
    .strictObject({
      skill: Id,
      damage: z.number().int().min(0),
      ranged: z.boolean().default(false),
      /** The ammunition type it fires (an `ammo.type` of some item); each shot uses one round. */
      ammo: Id.optional(),
      /** Rounds it holds when loaded (a revolver's six); reloading in combat costs a turn. Needs `ammo`. */
      ammoMax: z.number().int().min(1).optional(),
      /** Its family of sounds; left out, a ranged weapon is a `firearm` and any other a `blade`. */
      sound: SoundGroup.optional(),
    })
    .optional(),
  armor: z.strictObject({ value: z.number().int().min(0) }).optional(),
  /**
   * A round for weapons that fire `type`. A `recoverable` round (an arrow) that misses is picked
   * up after a won fight; one that hits, and every bullet, is spent. A `reserve` round (a silver
   * bullet) is fired only once the ordinary rounds of its type are gone. Needs `stackable`.
   */
  ammo: z
    .strictObject({ type: Id, recoverable: z.boolean().default(false), reserve: z.boolean().default(false) })
    .optional(),
  consumable: z.strictObject({ effects: Effects, uses: z.number().int().min(1).default(1) }).optional(),
  /** Modifiers while equipped or carried (`carried: true`). */
  modifiers: z.array(PassiveModifier.extend({ carried: z.boolean().default(false) })).default([]),
  scripts: z.strictObject({ onUse: ScriptId.optional(), onEquip: ScriptId.optional() }).default({}),
  /** What the item costs, in the universe's money: in the starting shop and at a merchant. An item without a price is not for sale either way. */
  price: z.number().int().min(0).optional(),
  /** Whether a custom character may buy the item before the game (`settings.creation.custom`). Needs a `price`. */
  buyableAtStart: z.boolean().default(false),
}).refine((i) => !i.buyableAtStart || i.price !== undefined, { message: 'an item buyable at the start needs a price', path: ['price'] });
export type Item = z.infer<typeof Item>;

/**
 * The places a character wears things, one item each (design bible 06, after drd-game's
 * equipment): a melee weapon in the hand, a ranged weapon in its own place, armour on the body.
 * Everything else is only carried.
 */
export const EQUIP_SLOTS = ['hand', 'ranged', 'armor'] as const;
export type EquipSlot = (typeof EQUIP_SLOTS)[number];

/** Where an item is worn, or undefined for an item that is only carried. */
export function itemSlot(item: Pick<Item, 'weapon' | 'armor'>): EquipSlot | undefined {
  if (item.weapon) return item.weapon.ranged ? 'ranged' : 'hand';
  if (item.armor) return 'armor';
  return undefined;
}

export const EnemyAttack = z.strictObject({
  name: LocalizedText,
  /** Chance to hit before modifiers, as a percent. */
  chance: Percent,
  damage: z.number().int().min(0),
  /** Resource damaged; defaults to the universe's primary resource. */
  resource: Id.optional(),
  /** Condition applied on hit. */
  inflicts: Id.optional(),
  /**
   * The attack fires rounds: `item` is the round (an item of kind `ammo`), `rounds` how many the
   * weapon holds, loaded as the fight starts, and `reserve` how many more the enemy carries. Every
   * use spends one, hit or miss. Empty with a reserve, the enemy spends a turn reloading; with
   * nothing left the attack is out. What is left when the enemy falls, loaded and carried, lies
   * with it as loot.
   */
  ammo: z.strictObject({ item: Id, rounds: z.number().int().min(1), reserve: z.number().int().min(0).default(0) }).optional(),
  /** Used only when no other attack can be: the blow with the butt once the revolver is empty. */
  fallback: z.boolean().default(false),
  /** Its family of sounds; left out, an attack that fires rounds is a `firearm` and any other a `blade`. */
  sound: SoundGroup.optional(),
});

/** A clue on what a fallen enemy leaves: a clue of a location without what only a room's clue needs. */
export const RemainsClue = Clue.omit({ area: true, blocksProgress: true, repeatable: true });
export type RemainsClue = z.infer<typeof RemainsClue>;

/**
 * What an enemy leaves in the room when it falls (a body, a wreck): a mark on the room's painting
 * the party can step up to, with clues of its own and "search", which hands over its `loot`.
 * It stays to the end of the scenario. An enemy without `remains` leaves nothing and its loot is
 * picked up as the fight ends.
 */
export const Remains = z.strictObject({
  /** What the mark is called: "Cultist's body", "Wrecked drone". */
  label: LocalizedText,
  /** What the party sees standing over it. */
  description: LocalizedText.optional(),
  /** The fallen figure on the room's painting, a transparent cut-out. Without it the standing figure is laid down, greyed. */
  image: AssetPath.optional(),
  /** The remains seen close: the painting its clues are placed on. Without it the room's painting is pushed in. */
  closeup: AssetPath.optional(),
  /** "Search": its name, where it sits on the close view, and the minutes it takes. */
  search: z.strictObject({ label: LocalizedText.optional(), position: ImagePosition.optional(), costMinutes: Minutes.default(2) }).prefault({}),
  /** Clues on every remains of this kind (a tattoo all of them wear); positions are points of the close view. */
  clues: z.array(RemainsClue).default([]),
  /**
   * One of this kind knocked out and bound, where he looks different from a body (wrists behind
   * his back): his figure on the room's painting and his close view. Without it the body's are used.
   */
  bound: z.strictObject({ image: AssetPath.optional(), closeup: AssetPath.optional() }).optional(),
  /**
   * The close views on another floor than the kind's own: the kind falls in several rooms, and
   * the ground under a close view is the room's. A fight names the one of its room
   * (`remains.ground` of its enemies); `clues` are pictures of the kind's clues by clue id.
   * The figure and every clue position are the same in all of them.
   */
  grounds: z
    .record(Id, z.strictObject({ closeup: AssetPath.optional(), boundCloseup: AssetPath.optional(), clues: z.record(Id, AssetPath).default({}) }))
    .default({}),
});
export type Remains = z.infer<typeof Remains>;

export const Enemy = z.strictObject({
  ...Named,
  image: AssetPath.optional(),
  /**
   * The part of `image` a round token shows (the order row of a fight): the centre of the head,
   * lens or whatever stands for its face, and the width of the square cut around it, all as
   * fractions of the image. Without it the token shows the upper part of the whole figure.
   */
  face: z.strictObject({ x: z.number().min(0).max(1), y: z.number().min(0).max(1), size: z.number().min(0.05).max(1) }).optional(),
  health: z.number().int().min(1),
  armor: z.number().int().min(0).default(0),
  attacks: z.array(EnemyAttack).min(1),
  /** How quick it is, on the scale of an attribute: a tenth of it is added to the d10 of initiative. */
  speed: Percent.default(50),
  /** Modifier applied to the party's flee check. Agile monsters are negative. */
  fleeModifier: Delta.default(0),
  /**
   * Whether a blow with the flat can knock it out (a man, a beast). A machine or a thing that
   * should not be takes no such harm: blows with the flat do nothing to it.
   */
  stunnable: z.boolean().default(true),
  /** What it sounds like going down; left out, a `body`. */
  fall: FallSound.optional(),
  /** Counters incremented on the party when this enemy is defeated. */
  countsAs: z.array(Id).default([]),
  /** What it carries: each entry is found with `chance`, `quantity` pieces of it at once. */
  loot: z.array(z.strictObject({ item: Id, chance: Percent.default(100), quantity: z.number().int().min(1).default(1) })).default([]),
  remains: Remains.optional(),
});
export type Enemy = z.infer<typeof Enemy>;

/** `quantity` counts pieces of a stackable item (twelve cartridges), not packs. */
const ArchetypeItem = z.strictObject({ item: Id, equipped: z.boolean().default(false), quantity: z.number().int().min(1).default(1) });

/**
 * Where a character comes from (a child of the street, a sergeant of a colonial regiment): one
 * per character built at creation. It moves the starting attributes and skills before the points
 * are spent and brings what points cannot buy: perks, abilities, a higher resource maximum,
 * items on top of what the starting money buys.
 */
export const Background = z.strictObject({
  ...Named,
  /** Who this is, in the narrator's voice; `description` says what it gives. */
  flavor: LocalizedText.optional(),
  /** Icon tile, relative to the universe folder. */
  icon: AssetPath.optional(),
  /** The background as a picture, shown on character creation's stage while its card is in focus. */
  scene: AssetPath.optional(),
  /** Added to the starting value of an attribute or a skill; the creation ranges still bound the result. */
  attributes: z.record(Id, Delta).default({}),
  skills: z.record(Id, Delta).default({}),
  perks: z.array(Id).default([]),
  abilities: z.array(Id).default([]),
  resourceMaxDelta: z.array(z.strictObject({ resource: Id, delta: Delta })).default([]),
  /** Items the character starts with beside the bought ones. */
  items: z.array(ArchetypeItem).default([]),
  /** Money added to the starting money. */
  money: z.number().int().min(0).default(0),
});
export type Background = z.infer<typeof Background>;

/** Alternative starting equipment the player may pick at character creation instead of the archetype's `items`. */
export const ArchetypeKit = z.strictObject({
  ...Named,
  items: z.array(ArchetypeItem).default([]),
});
export type ArchetypeKit = z.infer<typeof ArchetypeKit>;

/**
 * Another face of an archetype the player may pick at creation: its own portrait and, where the
 * language marks it (Czech "Vyšetřovatelka" / "Vyšetřovatel"), the name and description that go
 * with it. What is left out stays the archetype's.
 */
export const ArchetypeLook = z.strictObject({
  portrait: AssetPath,
  name: LocalizedText.optional(),
  description: LocalizedText.optional(),
});
export type ArchetypeLook = z.infer<typeof ArchetypeLook>;

/**
 * Predefined character build: the starting point of character creation. With a `background` it
 * is a filled-in sheet of the custom character (`settings.creation.custom`): its attributes and
 * skills are the final values, `perks` the picked ones, `items` what was bought, and the player
 * may change all of it by the same rules; what the background gives is not repeated here.
 */
export const Archetype = z.strictObject({
  ...Named,
  background: Id.optional(),
  portrait: AssetPath.optional(),
  /** Other faces of the same build beside `portrait`; the numbers do not change. */
  looks: z.array(ArchetypeLook).default([]),
  attributes: z.record(Id, Percent),
  skills: z.record(Id, Percent),
  perks: z.array(Id).default([]),
  abilities: z.array(Id).default([]),
  /** Default equipment; `kits` are the alternatives offered at creation. */
  items: z.array(ArchetypeItem).default([]),
  kits: z.array(ArchetypeKit).default([]),
  resources: z.record(Id, z.number().int().min(1)).default({}),
  /** Money the archetype starts with; counts only when the universe's `settings.money` is on. */
  money: z.number().int().min(0).default(0),
});
export type Archetype = z.infer<typeof Archetype>;
