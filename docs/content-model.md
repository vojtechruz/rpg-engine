# Content model

How universes, campaigns and scenarios are written, validated and loaded.
The schemas live in `packages/content-schema` (Zod); this document explains the
decisions behind them. Field-level detail is in the schema source and in the
generated JSON Schema files under `schemas/`.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Authoring format | YAML, validated by Zod; JSON accepted too | Comments and multi-line text for humans, JSON for AI generation, one schema for both |
| Logic in content | Declarative only: `Condition` and `Effect` data, no code | Generatable, validatable, replayable; the engine owns the rules |
| Script hook | `{ script: id }` condition atom and `{ type: script }` effect, resolved against a registry of TypeScript functions in the universe package | Escape hatch without code in data; scripts return effects, never mutate state |
| Localization | Inline: a text is a string (default language) or `{ cs: ..., en: ... }`; the same for per-language assets such as narrator audio (`audio`, `narration` fields) | Text stays next to the data it describes |
| Voice direction | Inline audio tags in a spoken text: `[nervous] …  [gasps] …`; shown text has them removed (see [narrator-tts.md](narrator-tts.md), "Audio tags") | The direction sits at the exact word it applies to, once per language |
| Identifiers | `lower-case-with-dashes`, unique per entity type, referenced by id | Stable, readable, checkable |
| Time | Whole minutes from scenario start; `startsAt` gives the clock | One number to compare and add |
| Strictness | Every object is strict: unknown keys are errors | Catches typos in hand-written and generated content alike |
| Defaults | Optional fields have defaults applied at parse time | Content stays short; the engine always sees complete objects |

## Layers and files

```
content/
  game.yaml              optional: what belongs to no universe; `scenes.picker` = paintings behind the
                         world picker (id, image relative to content/, alt), one drawn per opening
  images/scenes/         the picker paintings (WebP q85, with their .gen.json)
  universes/<universe-id>/
    universe.yaml        manifest: id, name, languages, settings, narrator, scenes (title and settings paintings, the menu's New campaign and Saved games pictures, `table`: the top-down desk or bench play lies on, `watch`: the painted face of the title bar's watch, `newMember`: the picture of the New character card in party creation), barIcons (the universe's own drawings for the title bar buttons), hotspotMarks (pictures for the marks on location paintings: `clue`, `area`; each optional, a missing one keeps the theme's drawn mark; a mark with nothing more to give is greyed by the UI), slotIcons (ghost icons of the three equipment slots `hand`, `ranged`, `armor`, shown faintly in an empty slot tile; each optional, a missing one leaves the tile with its name only)
    attributes.yaml      skill-groups.yaml   skills.yaml      resources.yaml
    conditions.yaml      abilities.yaml      perks.yaml       items.yaml
    backgrounds.yaml
    enemies.yaml         archetypes.yaml     events.yaml
    images/              relative paths from the YAML: portraits/ (archetypes), items/, enemies/,
                         icons/ (sheets and 64 px tiles), scenes/ (the paintings `scenes` names)
  campaigns/<campaign-id>/
    campaign.yaml        graph of scenarios with branch conditions; `order` places it in the menu
    scenarios/<scenario-id>/
      scenario.yaml      acts, goals, deadlines, timed events, endings
      locations/*.yaml   one place per file, with its rooms (a list or a single location)
      dialogues/*.yaml   NPC dialogue trees
      combats/*.yaml     encounter definitions
      merchants/*.yaml   who sells and buys, and what
      images/ audio/     generated assets, referenced by relative path: `<location id>.webp`,
                         `map-<act id>.webp`, NPC portraits, narrator recordings
```

Entity files of a universe are optional; the loader merges the ones it finds
into one `Universe` object. The same applies to the scenario sub-folders.

## Campaigns

`campaign.yaml` names the universe, the `start` scenario and one node per
scenario. A node's `next` lists branches `{ condition, scenario }` evaluated
against the final state of the scenario that just ended (flags its endings
set, items the party carries, counters); the first match is the next scenario
and no match ends the campaign, after which the optional `epilogue` shows.
`restBefore` (default true) says whether the party rests on the way: resources
refilled and `rest` conditions healed. Scenario flag ids therefore share one
namespace across a campaign; a flag set in scenario one can gate a clue or an
exit in scenario two. The loader checks that `start` and every branch point at
a node and that every node's scenario exists.

`party` says how the party of a new campaign is put together (its size is the
start scenario's `partySize`). `mode: open` (default) lets the player fill the
slots from the universe's archetypes and change each one as far as
`settings.creation` goes; `archetypes` lets them pick who comes, everyone
plays as written; `fixed` makes the party exactly `members` and leaves
nothing to pick. `members` lists the archetypes the story needs, in party
order (the first is the lead): they sit in the first slots and cannot be
removed or changed, in any mode. `recommended` is what the "Recommended party"
button fills the free slots with (default: the universe's first two
archetypes). The loader checks that the ids are archetypes of the campaign's
universe and that `members` fit the start scenario's size. The modes are an
interface rule: the engine's `start` still checks only the size and each
sheet against `settings.creation`.

Two universes ship with the repository: `lovecraft` (the main example, with
the two-scenario `missing-scholar` campaign: the harbor follows the cellar
only when the professor survived) and `drift`, a hard sci-fi stub with the
`cold-start` campaign. `drift` has no mental resource, different attributes,
skills and resources, exact odds and no skill growth; it exists so that any
assumption about the first universe creeping into the core or the app shows
up as a failing test or a broken screen.

## Core types shared by everything

### Condition

A boolean expression over the game state. Combinators `all`, `any`, `not`;
atoms:

| Atom | Reads | Options |
|---|---|---|
| `skill`, `attribute`, `resource`, `counter` | a numeric value | `gte`, `lte`, `eq`; `who`: `actor`, `party-best`, `party-any`, `party-all` |
| `flag` | a story flag | `value` (default true) |
| `item` | inventory | `who`: `actor` or `party`; `present` |
| `money` | the purse: `actor` (the acting character's) or `party` (all purses together) | `gte`, `lte`, `eq`; never true where the universe has no money |
| `hasCondition`, `perk`, `background` | character state (`background`: the one picked at creation) | `who` |
| `clue` | discovery state | `state`: `glimpsed`, `noticed`, `resolved` |
| `time` | scenario clock | `before`, `after` in minutes |
| `act` | current act | |
| `script` | a registered script | `args` |

The `skill` atom compares the character's base skill, without item, perk or
condition modifiers; those count only when rolling (see
[engine.md](engine.md)).

```yaml
condition:
  all:
    - { skill: occultism, gte: 50 }
    - any:
        - { flag: knows-the-order }
        - { not: { item: lantern } }
```

### Effect

The only way content changes state. Each effect has a `type` and is logged by
the engine:

`setFlag`, `changeResource`, `addItem`, `removeItem`, `changeMoney`, `addCondition`,
`removeCondition`, `incrementCounter`, `passTime`, `revealClue`, `resolveClue`,
`progressGoal`, `moveTo`, `startCombat`, `clearRemains`, `startDialogue`, `startTrade`, `narrate`,
`endScenario`, `script`.

`changeMoney` takes a `delta` and `who`. A gain goes to the actor, or with
`who: party` to the leader. A cost comes from the actor alone, or with
`who: party` from the actor first and then from the others. A purse never
goes below zero, so an option that costs money carries a `money` condition
for the same amount (and an `unavailableText`, and the price in its `hint`). This is for a
one-off cost (a bribe, a fare); a place that sells things is a merchant (below), not a list
of such options:

```yaml
- label: { cs: "Dát mu tři dolary na láhev", en: "Give him three dollars for a bottle" }
  condition: { money: party, gte: 3 }
  effects: [{ type: changeMoney, delta: -3, who: party }]
```

### Check

A d100 skill test. Content gives the skill, situation-specific named
modifiers and an outcome per degree of success (`critical`, `success`,
`partial`, `failure`, `fumble`; `success` and `failure` are required, the rest
fall back). The engine adds modifiers from conditions, items, perks and the
environment and computes skill growth. `passive: true` means no visible roll
and no time cost.

### Interaction

What a clue, event or NPC does when engaged: `describe` (flavor and effects),
`check`, `choice` (options with condition, time cost, check or effects),
`dialogue`, `trade` (opens a merchant), `combat`. Flat by design: longer flows chain through flags and
revealed clues.

## Scenario structure

- **Scenario**: acts, timed events, endings, start location and time.
- **Act**: available places, goals (`counter` advanced by `progressGoal`,
  `flag`, `reach`), optional deadline with `onDeadline`, `onComplete`, and
  `next` branches (first matching condition wins); an optional `map` painting
  behind the node overlay (without one the nodes sit on the plain surface).
- **Location**: `place` on the act map or `room` inside a place, with its
  `image` (the dashed placeholder frame stands in while it is missing). Exits
  carry time cost and conditions; a `lockedText` shows a locked exit instead of
  hiding it. `onFirstEnter`, `onEnter`, `entryCheck`, narrator line.
- **Clue**: position on the image, `visibleIf`, `notice` (the roll made when the
  party first looks at it, not on entering the place: failure tells `missedText` (the linter warns without it),
  the plain look; partial tells `glimpsedText`, more and that something is missed;
  success finds the clue), `retryIf` and `retryHint` (what gives one more go at a
  look or a failed check that came up short, and the hint shown until it holds;
  without `retryIf` a short look is final and a failed check may be tried again),
  `blocksProgress` (the linter warns when such a clue hides behind `notice`), `repeatable`,
  `costMinutes`, and its interaction. An optional `image` is the clue seen
  close: it takes the place of the location's painting while the clue is open;
  without it the location's painting is pushed in on the clue's position. The
  engine keeps the party's last work on every clue (`clueRecords` in the state:
  the stretch of the log it wrote and the clock around it), which the clue's
  view and the casebook read.
- **Area**: a part of a location to step up to (`areas` on the location:
  `id`, `label`, `position` of its mark, optional `image`, `description` and
  `visibleIf`). A clue lies in an area by naming it in `area`; its `position`
  is then a point of the area's view. One level deep; stepping up costs no
  time and is not kept in the game state.
- **Dialogue**: an NPC (`name`, optional `portrait`) and nodes with options;
  an option may carry a check with `next` and `nextOnFailure`.
  An option whose `condition` fails stays listed, greyed, with a reason under it: its
  `unavailableText` when written, else what the party is short of (money, an item, a skill,
  attribute or resource below its `gte`), else a general line.
- **Merchant** (`merchants/*.yaml`, 2026-12-20): somebody who sells and buys. `npc` (`name`,
  optional `portrait`), a `greeting` and a `dealText`; `sells` lists items, each with an
  optional `stock` (purchases for the scenario; left out, there is always more); `buys` says
  what is taken back: `kinds` of items, a `ratio` of their price (default 0.5) and a `purse`.
  - **Prices** are the items' `price`. One purchase is one pack (`packOf`), as in the starting
    shop; a thing sold is priced by the piece, so a bandage worth 1 goes for 0.5.
  - **A deal is a basket**: things bought and things sold together. Only its balance is
    rounded, against the party: it pays up to the whole coin and is paid down to it. One
    bandage alone goes for nothing and can still be sold; two make a coin.
  - **What a merchant takes**: only the `kinds` it names, never an item of kind `clue` or one
    without a price. The grocer takes tools and consumables, not the revolver off a dead man.
  - **The purse** is what the merchant can pay out in the scenario. What the party pays for
    goods goes into it. Empty, the merchant only sells.
  - **Opening it**: a dialogue option with `trade: <merchant>` (leaving the trade comes back to
    the node the option stands in; a failed check on the option goes to `nextOnFailure`), a
    clue with `interaction: { type: trade, merchant }`, or the effect `startTrade`. A trade
    costs no time of its own; the clue that leads to it does.
  - **State**: `state.merchants[id]` keeps the purse and what was sold, for the scenario.
- **Combat**: enemies with counts, `mandatory`, environment modifiers,
  minutes per round, `onVictory`, `onDefeat`, `onFlee`.
- **Ending**: outcome (`success`, `partial`, `failure`), texts and
  campaign-level effects.

## Universe structure

Attributes (with an `icon` tile), skill groups, skills (`icon`), resources (with
`onDepleted` and a trauma condition), status conditions (modifiers, duration, resource
max deltas, `icon`), abilities, perks (`requirement` condition, modifiers, granted
abilities, resource max deltas, `startingMoney`; `flavor` and `scene`, no icon: its card shows a crop of the scene; a perk without `requirement` comes only from an archetype, a background or a creation pick and is never earned or listed as locked), backgrounds (see below), items (weapon, armor, consumable, tool, clue, misc; `weight`; modifiers
while equipped or carried; script hooks; `image`), enemies (attacks, armor, flee
modifier, counters they feed, loot; `image`), archetypes (starting values, perks,
items and alternative equipment `kits`; `portrait`, and `looks`: other faces of the same build the player may pick at creation, each a `portrait` with the `name` and `description` that go with it, e.g. the other grammatical gender), random events (weighted deck with
triggers and conditions) and settings. Image paths are relative to the universe folder
(design bible 03 and 10 for sizes and names):

- `oddsDisplay` per context (`bands`, `exact`, `hidden`) and the band labels,
- `showGlimpsedClues` (no effect since 2026-12-16: every thing in sight shows until looked at), `skillGrowth`,
- `degrees`: critical divisor, partial margin, fumble threshold,
- `combat`: flee skill, unarmed skill and damage, guard modifier, travel
  event chance,
- `primaryResource`, `mentalResource`,
- `carry`: encumbrance, off unless `enabled`. Capacity is
  `base + perPoint × attribute`; a character whose item weights add up to
  more gets the `penalty` modifiers on every check (labelled `overloaded` in
  the breakdown) until the load drops. Nothing is refused. `unit` is shown
  after weights,
- `creation`: what character creation may change on an archetype: `enabled`,
  `attributePoints` and `skillPoints` on top of the archetype (lowering a
  value refunds), `attributeShift` / `skillShift` (how far from the
  archetype), `attributeRange` / `skillRange`, `step`; `names`, the lists a
  party is named from: `given` (groups of first names, say `feminine` and
  `masculine`), `family` (surnames, joined after a first name; may be empty)
  and `portraits` (portrait path to group, so a face and a name agree; a
  portrait not listed draws from every group). A custom character is
  prefilled with a name and the dice beside the name field draws another for
  anybody. Names are plain strings, the same in every language; and `custom`, the
  template of the custom character the player may build instead of picking an
  archetype (absent: none): `name` and `description` for its card,
  `attributes` (the flat value every attribute starts at), `skills` (starting
  values; an unlisted skill follows its base attribute, so list them all to
  start low), `attributePoints` / `skillPoints` (they replace the ones above;
  the shifts do not apply, only the ranges), `backgrounds` (the ones it picks
  exactly one of; none listed: no backgrounds), `perks` and `perkPicks` (the
  perks it may pick and how many), `image` (its own picture: an empty place in the universe's style, on its card and
  until a portrait is picked; without it the card shows a line icon),
  `portraits` (the pool it picks one from; the shipped universes keep four spare
  `portrait-custom-N.png` there),
  `money` (what it buys its kit for), `resources`,
- `money`: optional money, `{ enabled, currency }`. Off by default: nobody
  carries any. On, every character has a purse (an archetype's `money`, or
  what a custom character did not spend at the start) and the sheet shows
  it. `currency` is the sign written before an amount; the starting shop
  uses it even with money off,
- `narrator`: voice and style description, and `tts.<provider>` settings (voice id, model, provider keys) for `tools/narrator-tts`.

**Ability scenes.** An attribute or a skill may carry `scene`, a square picture of the ability
at work (design bible 03 `ability_scene`). Character creation shows it in place of the portrait
while the ability's row is in focus; without it nothing changes.

**Backgrounds** (`backgrounds.yaml`). Where a character comes from: `name`, `flavor` (who this
is, in the narrator's voice), `description` (what it gives), `icon`, `scene`, and what it gives:
`attributes` and `skills` (added to the template's starting values before the points are spent;
the creation ranges still bound the result), `perks`, `abilities`, `resourceMaxDelta`, `items`
(on top of what the starting money buys) and `money`. A background is worth having for what the
points cannot buy; keep the numeric part the same size for every background of a universe, so
changing one never breaks a budget. A perk has the same `flavor` beside its `description`.

**An archetype with a `background`** is a sheet of the custom character filled in beforehand,
not a build with rules of its own: `attributes` and `skills` are the final values, `perks` the
picked ones (what the background gives is not repeated), `items` the purchases. With an empty
sheet it plays exactly as written; the player may change the background, the numbers, the perks
and the purchases by the template's rules. The loader refuses `abilities`, `resources`, `kits`
and `money` on it, a perk or background the template does not offer and an item the shop does
not sell; `packages/core/test/background.test.ts` checks that every shipped one fits the budget
with every point spent. Every shipped universe is built this way; an archetype without a background keeps the
older rules (`creation.attributePoints` and the shifts on top of the archetype).

**Starting shop.** An item with `buyableAtStart: true` and a `price` is sold to a custom
character before the game; nothing else is, however cheap. A piece of a `consumable` or
`stackable` item may be bought more than once, anything else once. What is bought goes into
its free slot by itself (see Equipment slots), the rest waits in the pack. Money left over stays with the character when
the universe's `settings.money` is on, and is gone when it is off. In play a scenario spends
and earns money with the `changeMoney` effect and gates on it with the `money` condition;
an item's `price` is still read only here, a scenario names its own prices.

**Equipment slots.** A character wears at most one item in each of three slots (2026-12-17,
after drd-game's equipment): `hand` takes a melee weapon (`weapon` without `ranged`), `ranged`
a ranged weapon, `armor` an item with `armor`. Nothing else is worn: tools, consumables and
clues are only carried, so their `modifiers` must say `carried: true` (the content check
reports one that does not). Wearing an item puts away what held its slot. An archetype's or a
kit's `equipped: true` must name a weapon or armour, at most one per slot; the content check
reports two armours or two melee weapons worn at once. A save from before slots that wore two
items of one slot keeps the first worn when it is loaded.

**Enemy figures.** An enemy's `image` is the cut-out that stands in the combat scene. Whatever
the party fights, a person, a beast or a machine, is drawn facing the viewer; the rule and its
wording for the generator are in the design bible (03 "Enemies face the viewer" and each
universe's style block). `face: { x, y, size }` names the part of the image a round token
shows in the order row of a fight: the centre of the head (a machine's lens) and the width of
the square cut around it, as fractions of the image. Without it the token shows the upper part
of the whole figure, where a face is a few pixels.

**Initiative.** The order of a fight is rolled once as it starts (2026-12-19): d10 plus a tenth
of an attribute. The universe names the attribute in `settings.combat.initiativeAttribute`
(lovecraft `agility`, gaslight `dexterity`, drift `reflexes`); an enemy has one number for it,
`speed`, on the same 0–100 scale (default 50; a hound 70, a cultist 40). Higher goes first and
the party wins a tie, so the party no longer always opens the fight.

**Remains.** An enemy with `remains` stays in the room where it fell (2026-12-19) as something
to step up to, like an area: `label` ("Cultist's body"), `description`, `image` (the fallen
figure on the room's painting; without it the standing figure is laid down), `closeup` (the view
its clues are placed on; without it the room's painting is pushed in), `search` (`label`,
`position` on the close view, `costMinutes`, default 2) and `clues`. A clue there is a location's
clue without `area`, `blocksProgress` and `repeatable`; its `position` is a point of the close
view and its `image` is in the universe's folder. `imageWhen: found` on any clue shows its image
only once its notice roll has found it. The enemy's `loot` is rolled as it falls and lies on the
remains: "Search" hands it to whoever looks (a kind with no `loot` at all, a beast, has no "Search"). An enemy without `remains` leaves nothing and its
loot is picked up as a won fight ends. A fight can add to its own fallen in
`enemies[].remains`: `positions` (where each lies on the room's painting, one place per enemy in
the order they are counted, on free floor and left to right in the order of the fight's row, each with an optional `size`, how large the
figure is there against one at the front of the floor, so one deep in the room is smaller;
`position` is the place of the first; one
without a place lies along the floor), `clues` (only theirs, on the first of them to fall; images
in the scenario's folder) and `none: true` (nothing stays).
Every fallen enemy is a remains of its own (2026-12-30, as in the sister game, where each lies
where it stood; before, those of one kind from one fight shared one with a `count`). Its id is
`fallen-<combat>-<enemy>`, with `-2`, `-3` for the next of the kind, and its clues are `<that id>-<clue id>` (`-search` for the search), so
a condition can ask for them. The effect `clearRemains` (`location` optional, the current one
otherwise) takes them away. An enemy kind is `stunnable` unless it says otherwise (2026-12-30): blows with the flat knock it
out instead of killing it, and what becomes of it is decided in the room (bound, finished, left;
06 "Knocked out"). A machine or an unnatural thing sets `stunnable: false`. The effect
`enemyFate` is written by the engine into that choice; content has no use for it.
A fight can name a dialogue for its captives, `enemies[].remains.interrogation`: one of them
knocked out and bound carries the clue `<remains id>-ask`, which opens it. Keep what he says a
shortcut to something found another way too.
Remains last to the end of the scenario and are not carried into
the next one.

A location can carry `imageVariants`, other paintings of the same place for when it has changed:
a list of `{ if: <condition>, image }`, of which the first whose condition holds is shown instead
of `image` (the river stair of `river-stair/new-file` drops a man from the painting once the fight
with him is won). The variants have the size and composition of `image`, because clue positions
are shared; the engine's views hand the place out with the chosen painting as `image`. A fight is
shown over the variant its `onVictory` flags bring (`fightBackdrop`), so those fought are not
both painted in and standing on the stage as figures.

**Enemy rounds.** An enemy's attack with `ammo: { item, rounds, reserve }` fires rounds
(2026-12-19): `item` is the round's item, `rounds` how many the weapon holds, loaded as the fight
starts (a revolver's six, a derringer's two), and `reserve` how many more the enemy carries
(default 0). Every use spends one, hit or miss. Empty with a reserve, the enemy spends its turn
reloading, as a party member does; with nothing left the attack is out and the enemy uses its
others. A `loot` entry takes `quantity` (default 1) for a thing carried in several pieces. An attack with `fallback: true` is used only when no other can be (the
butt of the empty revolver). The rounds an enemy did not fire, in the weapon and in the reserve, lie with it when it falls, beside
its `loot`: found by "Search" on its remains, or picked up as a won fight ends when it leaves
none. The count is not shown; the log says when a shot was the last.

**Sounds of attacks.** `weapon.sound` on an item and `sound` on an enemy's attack name the
family of sounds the attack plays (`blade`, `blunt`, `unarmed`, `firearm`, `energy`,
`creature`, `voice`; design bible 11 "Sounds of a fight"). Left out, a weapon that shoots or an attack
with `ammo` is a `firearm` and any other a `blade`. The engine ships one set of sounds for all
universes; `universe.yaml -> sounds` replaces a key (`firearm-hit`, `blade-miss`, `fall`, `steps`, `coins`, `note`, `page`,
`reload`) with the universe's own files, paths relative to the universe folder. An enemy with
`fall: machine` goes down with the key `fall-machine` instead of `fall` (a drone clatters, it
does not drop like a body).

**Ammunition.** A weapon with `weapon.ammo: <type>` fires rounds of that type (2026-12-18,
after drd-game's A18): an item with `kind: ammo` and `ammo: { type }` is such a round, and it
must be `stackable`. Each shot uses one round, whatever the roll. A weapon with `ammoMax`
holds that many (a revolver's six): it shoots from what is loaded, "Reload" in combat fills it
from the carried rounds and costs the turn, and every fight begins with the worn weapons
loaded as full as the rounds allow (between fights there is time). A weapon without `ammoMax`
(a bow) shoots straight from the stack. A round with `recoverable: true` (an arrow) that misses
is picked up by its shooter after a won fight; one that hits is spent, and so is every bullet.
A round with `reserve: true` (a silver bullet) is fired only once the ordinary rounds of its
type are gone, as drd-game fires plain arrows before silver ones.
Without rounds the weapon cannot attack and the default attack falls to the next weapon or the
fists. Enemies shoot without counting. A weapon given away or dropped leaves its rounds in the
pack. `packOf` sets how many pieces one purchase in the starting shop gives (a box of twelve;
`price` is for the box, `weight` for one piece), and an archetype's or kit's item takes
`quantity` for pieces of a stackable item (`{ item: cartridges, quantity: 12 }`). The content
check reports `ammoMax` without `ammo`, an `ammo` type no item provides, ammunition or a pack
that is not stackable, and warns about a starting weapon with no rounds of its type; the
Kit step of character creation says the same about a bought weapon.

**Links in descriptions.** An entity's `description` may link to another entity of the
universe: `{skill:library-use} +10` shows the skill's name and, in the game's tooltip, opens
that skill's tooltip; `{condition:sedated|under chloral}` shows its own label instead (for an
inflected form). Kinds: `condition`, `perk`, `skill`, `attribute`, `item`, `enemy`. The loader
reports an unknown kind or an id the universe lacks as an error (`validateUniverseLinks`).
Wherever a text is shown as plain text the markup becomes the name or the label, so a link
never shows raw. The glossary screen shows every description with its links; write the
mechanics first, as the data gives them, then at most one line of flavour, and describe a clue
item only as an object (the glossary leaves clues out, but tooltips show them, and a clue's
meaning belongs to the story).

## Validation layers

1. **Shape**: Zod schemas, strict objects, defaults applied. Errors name the
   file and path.
2. **References**: every id used exists in the universe or scenario (skills,
   items, locations, clues, goals, acts, endings, dialogues, combats, merchants,
   dialogue nodes, enemies). Errors.
3. **Lint**: playability rules as warnings. A clue with `blocksProgress` is a
   `choice` with at least two options; every goal has an effect that can
   complete it; rooms have a place as parent and acts list places only; the
   start location is available in act one; every location is reachable from
   the start; some effect ends the scenario. Merchants: everything on sale has a
   price; a merchant does not buy back at full price what it sells; and the
   purses of a scenario's merchants together (what the party can earn by
   selling) do not exceed what the scenario gives to spend money on (goods on
   sale, counted by their stock or once, and every cost in an effect).
4. **Files** (Node loader only): every image the content declares exists in
   its folder; a missing one is a warning, the game shows the placeholder
   frame for it.

The loading code is split in two: `assembleUniverse` and `assembleScenario`
work on already-read YAML texts and run in the browser; the Node loader reads
folders and delegates to them. A browser client cannot list directories, so
`content/manifest.json` (generated) lists the files of every universe and
scenario.

Run all three over the `content/` folder:

```powershell
npm run content:validate
```

Regenerate the manifest after adding or renaming content files:

```powershell
npm run content:manifest
```

Regenerate the JSON Schema files used as the contract for AI generation:

```powershell
npm run schema:json -w @rpg-engine/content-schema
```

## Script hooks

Scripts are not part of the MVP, but the model is ready for them:

- A universe package may register functions by id in a script registry, for
  example `lantern.on-use`.
- A script receives a read-only context (game state, actor, target, item,
  seeded random) and returns a list of `Effect`s or, for a condition atom, a
  boolean. It never mutates state directly, so the action log, replays and
  determinism are preserved.
- Content refers to scripts only by id; the loader will check the id against
  the registry once universes ship code.

## Example content

`content/universes/lovecraft` is a minimal Lovecraftian universe and
`content/campaigns/missing-scholar` a one-scenario campaign exercising every
feature: two acts, places with rooms, a blocking clue with three solutions,
glimpsed clues, dialogues with checks, a combat with three endings, timed
events and a deadline. The tests in `packages/content-schema/test` load it and
expect zero issues.

## YAML notes

Flow-style maps `{ cs: ..., en: ... }` need quotes around texts that contain a
comma or a colon followed by a space. Block style avoids the problem for longer
texts:

```yaml
text:
  cs: "Znamení Řádu. A ne jen tak nějaké: svolávací."
  en: The sign of the Order. And not just any one, a summoning.
```
