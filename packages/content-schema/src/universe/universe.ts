import * as z from 'zod';
import { Condition } from '../common/condition.js';
import { AssetPath, Delta, Id, Percent } from '../common/ids.js';
import { LanguageCode, LocalizedText } from '../common/text.js';
import { Interaction } from '../scenario/interaction.js';
import { Ability, Archetype, Attribute, Background, Enemy, Item, PassiveModifier, Perk, Resource, Skill, SkillGroup, StatusCondition } from './entities.js';

export const OddsDisplay = z.enum(['bands', 'exact', 'hidden']);
export type OddsDisplay = z.infer<typeof OddsDisplay>;

/** Universe-level rules the core reads. Everything here has a sensible default. */
export const UniverseSettings = z.strictObject({
  oddsDisplay: z
    .strictObject({ investigation: OddsDisplay.default('bands'), combat: OddsDisplay.default('exact') })
    .prefault({}),
  /** Labels of the odds bands, from worst to best. 3 to 5 entries. */
  oddsBands: z.array(LocalizedText).min(3).max(5).optional(),
  showGlimpsedClues: z.boolean().default(true),
  skillGrowth: z.boolean().default(true),
  degrees: z
    .strictObject({
      /** Critical success when roll <= target / criticalDivisor. */
      criticalDivisor: z.number().int().min(2).default(5),
      /** Partial success when roll <= target + partialMargin. */
      partialMargin: z.number().int().min(0).default(10),
      /** Fumble when roll >= fumbleFrom. */
      fumbleFrom: Percent.default(96),
    })
    .prefault({}),
  /** Combat rules the core reads. */
  combat: z
    .strictObject({
      /** Skill rolled to flee a fight; without it fleeing always succeeds. */
      fleeSkill: Id.optional(),
      /** Skill used to attack without a weapon; without it an unarmed character cannot attack. */
      unarmedSkill: Id.optional(),
      unarmedDamage: z.number().int().min(0).default(1),
      /**
       * Attribute behind initiative: at the start of a fight everybody rolls d10 plus a tenth of
       * it (an enemy a tenth of its `speed`). Without it a party member counts as 50.
       */
      initiativeAttribute: Id.optional(),
      /** Modifier on attacks against a guarding character. */
      guardModifier: Delta.default(-20),
      /** Default chance (percent) of a random event when travelling between places. */
      travelEventChance: Percent.default(20),
    })
    .prefault({}),
  /**
   * Character creation: what the player may change on an archetype before a
   * new game. Points are spent one per step above the archetype's value and
   * refunded one per step below it; every value stays within its range and
   * within `shift` of the archetype. With `enabled: false` the party starts
   * from the archetypes as written (a name and a kit may still be picked).
   */
  creation: z
    .strictObject({
      enabled: z.boolean().default(true),
      /**
       * Names for the party: a custom character is prefilled with one and the dice beside the
       * name field draws another for anybody. `given` holds groups of first names (say
       * `feminine`, `masculine`), `family` surnames joined after one, and `portraits` says
       * which group a portrait draws from, so a face and a name agree; a portrait not listed
       * draws from every group. Names are the same in every language.
       */
      names: z
        .strictObject({
          given: z.record(Id, z.array(z.string().min(1)).min(1)).default({}),
          family: z.array(z.string().min(1)).default([]),
          portraits: z.record(AssetPath, Id).default({}),
        })
        .refine((n) => Object.values(n.portraits).every((g) => g in n.given), { message: 'a portrait names a group that `given` does not have' })
        .optional(),
      attributePoints: z.number().int().min(0).default(0),
      attributeShift: z.number().int().min(0).default(10),
      attributeRange: z.strictObject({ min: Percent.default(1), max: Percent.default(100) }).prefault({}),
      skillPoints: z.number().int().min(0).default(0),
      skillShift: z.number().int().min(0).default(20),
      skillRange: z.strictObject({ min: Percent.default(0), max: Percent.default(100) }).prefault({}),
      /** Step the creation controls move by. */
      step: z.number().int().min(1).default(5),
      /**
       * The custom character: a blank archetype the player builds instead of picking one.
       * Every attribute starts at `attributes`, skills at `skills` (an unlisted one follows its
       * base attribute), and the points here replace the ones above; the shifts do not apply,
       * only the ranges. The player picks a portrait from `portraits`, one of `backgrounds`
       * (its bonuses move the starting values before the points), `perkPicks` of `perks`,
       * and buys items marked `buyableAtStart` for `money`. Absent: no custom characters.
       */
      custom: z
        .strictObject({
          name: LocalizedText,
          description: LocalizedText,
          attributes: Percent.default(40),
          skills: z.record(Id, Percent).default({}),
          attributePoints: z.number().int().min(0).default(0),
          skillPoints: z.number().int().min(0).default(0),
          /** The backgrounds to pick one of; none listed: characters have no background. */
          backgrounds: z.array(Id).default([]),
          perks: z.array(Id).default([]),
          perkPicks: z.number().int().min(0).default(1),
          portraits: z.array(AssetPath).default([]),
          /** The template's own picture: an empty place in the universe's style, shown on its card and until a portrait is picked. */
          image: AssetPath.optional(),
          money: z.number().int().min(0).default(0),
          resources: z.record(Id, z.number().int().min(1)).default({}),
        })
        .optional(),
    })
    .prefault({}),
  /**
   * Money. Optional: with `enabled: false` (the default) characters carry none, and what a
   * custom character does not spend in the starting shop is gone. With it on, every
   * character has a purse: the unspent rest stays in it and the sheet shows it. `currency`
   * is the sign written before an amount ("$", "£"); the starting shop uses it either way.
   */
  money: z.strictObject({ enabled: z.boolean().default(false), currency: z.string().default('') }).prefault({}),
  /**
   * Encumbrance. A character carries `base + perPoint × attribute` of item
   * `weight` (the attribute is optional); above that the `penalty` modifiers
   * apply to every check until the load drops. Nothing is ever refused: a
   * heavy party is a slow, clumsy party, not a stuck one. Off by default.
   */
  carry: z
    .strictObject({
      enabled: z.boolean().default(false),
      base: z.number().min(0).default(0),
      attribute: Id.optional(),
      perPoint: z.number().min(0).default(0),
      /** Modifiers while overloaded; `when` works as on any passive modifier. */
      penalty: z.array(PassiveModifier).default([]),
      /** Label of the penalty in check breakdowns. */
      overloaded: LocalizedText.default('Overloaded'),
      /** Unit shown after weights, e.g. `kg`. */
      unit: z.string().optional(),
    })
    .prefault({}),
  /** Resource used by default for weapon and enemy damage. */
  primaryResource: Id,
  /** Resource used for mental damage, if the universe has one. */
  mentalResource: Id.optional(),
});
export type UniverseSettings = z.infer<typeof UniverseSettings>;

export const Narrator = z.strictObject({
  name: LocalizedText.optional(),
  /** Free-form voice description for the TTS pipeline. */
  voice: z.string().optional(),
  style: z.string().optional(),
  /**
   * Per-provider settings for the narrator audio generator (`tools/narrator-tts`),
   * keyed by provider id (`elevenlabs`, `google`, `azure`, `piper`). `voice` and
   * `model` are common; other keys are passed to the provider as they are.
   * `direction` holds audio tags put before every line (`[dramatically] [deep voice]`);
   * only models that perform tags use it.
   */
  tts: z.record(z.string(), z.looseObject({ voice: z.string().optional(), model: z.string().optional() })).default({}),
});
export type Narrator = z.infer<typeof Narrator>;

/** A random event drawn from the universe's deck (mythos-card equivalent). */
export const RandomEvent = z.strictObject({
  id: Id,
  weight: z.number().int().min(1).default(1),
  condition: Condition.optional(),
  /** Where it can trigger. */
  triggers: z.array(z.enum(['travel', 'time', 'rest'])).default(['travel']),
  interaction: Interaction,
});
export type RandomEvent = z.infer<typeof RandomEvent>;

/** A full-bleed painting behind a screen outside play (the title, the settings; design bible 03 `scene`). */
export const Scene = z.strictObject({
  id: Id,
  /** Path relative to the universe folder, e.g. `images/scenes/scene-title-harbour-dusk.webp`. */
  image: z.string().min(1),
  /** What the picture shows, for assistive technology and for a missing file. */
  alt: LocalizedText,
});
export type Scene = z.infer<typeof Scene>;

/** The buttons of the title bar of play a universe may draw itself (design bible 05 "Bar icons"). */
export const BAR_ICONS = ['map', 'party', 'glossary', 'narrator', 'settings', 'menu'] as const;
export type BarIcon = (typeof BAR_ICONS)[number];

/**
 * The universe's own drawings for the bar icons: per button a path relative to the universe
 * folder to a picture whose alpha is the drawing (the UI colours it). A button left out keeps
 * the engine's line icon.
 */
export const UniverseBarIcons = z.strictObject({
  map: z.string().min(1).optional(),
  party: z.string().min(1).optional(),
  glossary: z.string().min(1).optional(),
  narrator: z.string().min(1).optional(),
  settings: z.string().min(1).optional(),
  menu: z.string().min(1).optional(),
});
export type UniverseBarIcons = z.infer<typeof UniverseBarIcons>;

/**
 * The universe's own pictures for the marks on a location painting (design bible 03 `hotspot_mark`,
 * 06): paths relative to the universe folder. `clue` is a thing in the place to look at, `area` a
 * part of the place to step up to. One picture per kind: the UI greys a mark once it has nothing
 * more to give, so a new kind of mark needs no extra state pictures. A mark left out keeps the
 * theme's drawn one (05 `controls.hotspot.mark`).
 */
export const UniverseHotspotMarks = z.strictObject({
  clue: z.string().min(1).optional(),
  area: z.string().min(1).optional(),
});
export type UniverseHotspotMarks = z.infer<typeof UniverseHotspotMarks>;

/**
 * The universe's ghost icons of the equipment slots (design bible 04 family `slot`, after
 * drd-game): what an empty slot tile shows faintly beside its name. Paths relative to the
 * universe folder; a slot left out shows only its name.
 */
export const UniverseSlotIcons = z.strictObject({
  hand: z.string().min(1).optional(),
  ranged: z.string().min(1).optional(),
  armor: z.string().min(1).optional(),
});
export type UniverseSlotIcons = z.infer<typeof UniverseSlotIcons>;

/** The pools of scene paintings a universe draws from, one at random each time the game opens (design bible 06). */
export const UniverseScenes = z.strictObject({
  /** Behind the title panel. */
  title: z.array(Scene).min(1),
  /** Behind the settings panel; empty means the title pool serves there too. */
  settings: z.array(Scene).default([]),
  /**
   * The pictures of the title menu's cards that belong to no campaign (design bible 06): setting
   * out for New campaign, the archive for Saved games. Without them a title painting stands in.
   */
  newCampaign: Scene.optional(),
  saves: Scene.optional(),
  /**
   * The table the game lies on (design bible 05): a top-down painting of a desk or a bench, quiet
   * in the middle, shown behind every screen of play with the panels as panes of glass over it.
   * Without it play stands on the plain background.
   */
  table: Scene.optional(),
  /**
   * The face of the watch in the title bar (design bible 05 `controls.clock.face: dial`): a round
   * case with a blank dial seen from the front, cut to a circle; the engine draws the hour marks,
   * the hands and the time left over it. Without it the dial is a drawn rim.
   */
  watch: Scene.optional(),
  /**
   * The picture of the New character card in party creation (design bible 06): someone not yet
   * known, the face unseen. Without it the card shows a plain plus.
   */
  newMember: Scene.optional(),
});
export type UniverseScenes = z.infer<typeof UniverseScenes>;

/** The `universe.yaml` file. Entity lists live in sibling files and are merged by the loader. */
export const UniverseManifest = z.strictObject({
  id: Id,
  name: LocalizedText,
  description: LocalizedText.optional(),
  defaultLanguage: LanguageCode,
  languages: z.array(LanguageCode).min(1),
  settings: UniverseSettings,
  narrator: Narrator.optional(),
  /** Paintings for the title and settings screens; without them those screens show the plain surface. */
  scenes: UniverseScenes.optional(),
  barIcons: UniverseBarIcons.optional(),
  hotspotMarks: UniverseHotspotMarks.optional(),
  slotIcons: UniverseSlotIcons.optional(),
  /**
   * The universe's own sound effects (design bible 11): for a sound's key (`firearm-hit`,
   * `blade-miss`, `fall`, `reload`) the files to pick from, relative to the universe folder. A key
   * left out plays the engine's shared sound.
   */
  sounds: z.record(z.string().min(1), z.array(z.string().min(1)).min(1)).optional(),
});
export type UniverseManifest = z.infer<typeof UniverseManifest>;

/** The fully loaded universe: manifest plus all entity lists. */
export const Universe = UniverseManifest.extend({
  attributes: z.array(Attribute).min(1),
  skillGroups: z.array(SkillGroup).default([]),
  skills: z.array(Skill).min(1),
  resources: z.array(Resource).min(1),
  conditions: z.array(StatusCondition).default([]),
  abilities: z.array(Ability).default([]),
  perks: z.array(Perk).default([]),
  backgrounds: z.array(Background).default([]),
  items: z.array(Item).default([]),
  enemies: z.array(Enemy).default([]),
  archetypes: z.array(Archetype).default([]),
  events: z.array(RandomEvent).default([]),
});
export type Universe = z.infer<typeof Universe>;

/** File name -> schema for the optional entity files next to universe.yaml. */
export const universeEntityFiles = {
  'attributes.yaml': z.array(Attribute),
  'skill-groups.yaml': z.array(SkillGroup),
  'skills.yaml': z.array(Skill),
  'resources.yaml': z.array(Resource),
  'conditions.yaml': z.array(StatusCondition),
  'abilities.yaml': z.array(Ability),
  'perks.yaml': z.array(Perk),
  'backgrounds.yaml': z.array(Background),
  'items.yaml': z.array(Item),
  'enemies.yaml': z.array(Enemy),
  'archetypes.yaml': z.array(Archetype),
  'events.yaml': z.array(RandomEvent),
} as const;

export const universeFileToKey: Record<keyof typeof universeEntityFiles, keyof Universe> = {
  'attributes.yaml': 'attributes',
  'skill-groups.yaml': 'skillGroups',
  'skills.yaml': 'skills',
  'resources.yaml': 'resources',
  'conditions.yaml': 'conditions',
  'abilities.yaml': 'abilities',
  'perks.yaml': 'perks',
  'backgrounds.yaml': 'backgrounds',
  'items.yaml': 'items',
  'enemies.yaml': 'enemies',
  'archetypes.yaml': 'archetypes',
  'events.yaml': 'events',
};
