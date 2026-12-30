# Game core

`packages/core` is the rules engine: a pure TypeScript library with no UI or
Node dependency. It takes a loaded `Universe` and `Scenario` (see
[content-model.md](content-model.md)), keeps the whole game in one serializable
`GameState` and changes it only through actions. The Angular app is a thin
layer of signals over it; tests drive it directly.

## Shape

```
createContext(universe, scenario, scripts?)  -> EngineContext   indexes, built once
start(ctx, { party, seed })                   -> { state, events }
travel / interact / choose / dialogueChoose / endDialogue / useItem / equip / giveItem
combatAttack / combatReload / combatGuard / combatUseItem / combatAbility / combatFlee / combatView
summarizeState / serializeState / deserializeState   saves
locationView / optionsView / cluePreview / dialogueView / mapView / goalsView / clockView
```

- **Actions** take a state and return `{ state, events }`: a new state (the
  input is cloned, never mutated) and the log entries the action added. Invalid
  input throws `EngineError` with a `code`; the UI only offers valid actions, so
  this is a programming error, not a game event.
- **Views** are pure functions from `(ctx, state)` to what a screen needs:
  which clues show and how, which exits are open or locked, options with
  availability and odds, the current dialogue node, the act map, goals, clock.
- **Log**: every change leaves a structured `LogEntry` (`text`, `narration`,
  `move`, `check`, `item`, `resource`, `condition`, `perk`, `skill`, `flag`,
  `counter`, `clue`, `goal`, `act`, `event`, `ending`, `down`, `warning`). The
  UI renders it; it is also the replay record.
- **Determinism**: a 32-bit mulberry32 state lives in `GameState.rng`; every
  roll advances it. The same seed, party and actions replay identically, which
  is what saves, tests and future multiplayer need.

## Characters

A character is built from an archetype: attributes, skills (missing skills
fall back to the archetype's value of the skill's `baseAttribute`, else 0),
resources at their maximum (archetype override or the universe default),
starting perks, abilities (including those perks grant) and items. The first
party member is `main` unless the caller marks another one.

**Character creation** is a `CharacterSheet` on each `PartyMember` passed to
`start`: a name, final attribute and skill values, a `kit` id. `sheetBudget`
(`creation.ts`) resolves a sheet against the archetype and the universe's
`settings.creation`: points spent above the archetype, refunded below it,
every value within its range and within the allowed shift, the kit one of the
archetype's. It returns the final values, the points left and the issues; the
app calls it on every click and `createCharacter` refuses a sheet with issues
(`invalid-sheet`), so the screen and the engine agree by construction. A skill
without its own archetype value follows the moved attribute. A chosen kit
replaces the archetype's `items`.

**The custom character** is the archetype id `custom` (`CUSTOM_ARCHETYPE`):
`customArchetype(universe)` turns `settings.creation.custom` into a flat
archetype and `createContext` registers it beside the real ones, so the rest
of the engine does not tell them apart. Its sheet also carries `portrait`,
`perks` and `items` (the bought ones, one id per piece); `sheetBudget` spends
the template's points with no shift limit, requires a portrait of the pool
and exactly the allowed number of perks, and counts the items' prices against
the template's `money` (`money`, `moneyLeft`, `perkPicksLeft` on the budget).
On an ordinary archetype those three sheet fields are an issue. A party may
hold the custom character more than once.

**Backgrounds and built characters.** Where the template lists `backgrounds`,
a sheet also carries `background`: its attribute and skill bonuses move the
values the points are counted from, its perks, abilities, resource max deltas
and items join the character (`CharacterState.background` keeps the id; the
`background` condition atom reads it), and its `money` and a picked perk's
`startingMoney` add to the starting money. An archetype with a `background`
is built the same way (`isBuilt`): `sheetBudget` holds it to the template's
rules (`creationRules`), with the archetype's own numbers, perks and items
(`presetPurchases`) standing wherever the sheet is silent, so an empty sheet
is the archetype as written and any change is checked like a custom
character's. The budget also returns `background`, `perks`, `picks` and
`purchases`, which is what the screen draws from. A perk's
`resourceMaxDelta` applies at creation and when the perk is earned in play.

**The campaign's party rule.** `start` takes `partyRule` (the campaign's
`party`: `mode` and `members`) and refuses a party that breaks it with
`party-rule`: an archetype twice, a member of the campaign missing or
changed, anybody beside the members in a `fixed` party, a custom character
or a changed sheet outside `open`. `partyRuleBreach` returns the first such
problem in words. The creation screen never lets such a party through; the
check is for every other caller.

**Money** is optional (`settings.money.enabled`). When on, `createCharacter`
sets `CharacterState.money` to the budget's `moneyLeft`: an archetype's own
`money`, or what the custom character kept after the shop. When off the
field is absent. In play the `changeMoney` effect changes it (`changeMoney`
in `effects.ts`: a gain to the first purse given, a cost from each in turn,
never below zero) and leaves a `money` log entry with the new balance; the
`money` condition reads one purse or the party's sum. Both do nothing in a
universe without money (the effect logs a warning).

**Effective skill** = base skill + passive modifiers from status conditions,
perks and items (equipped items always, `carried: true` modifiers when merely
carried), each filtered by its optional `when` condition. The breakdown names
every source and the UI shows it before and after the roll.

**Carrying** (`carry.ts`): when the universe enables `settings.carry`, item
weights add up against `base + perPoint × attribute`. Over capacity the
universe's penalty modifiers join every check, named by `carry.overloaded` in
the breakdown; the load is read from the inventory on each check, so there is
no state to keep in step. Picking things up is never refused. `dropItem`
leaves an item behind for good (no location keeps a floor), `giveItem` hands
it to another party member; both log the moves as item entries.

The `skill` condition atom compares the **base** skill, not the effective one:
conditions ask what a character knows, tools and wounds count only when
rolling. Otherwise a lockpick set would grant a lockpicking perk.

## Checks

Target = effective skill + the check's own modifiers + environment modifiers
(set by combat). A d100 is rolled; the degree follows the universe's
`settings.degrees` (defaults in brackets):

| Degree | Rule |
|---|---|
| critical | roll ≤ max(1, floor(target / criticalDivisor [5])) |
| success | roll ≤ target |
| fumble | roll ≥ fumbleFrom [96] and roll > target |
| partial | roll ≤ target + partialMargin [10] |
| failure | otherwise |

Outcomes fall back as the content model says: critical → success, partial →
failure, fumble → failure. `critical`, `success` and `partial` count as
success for resolving clues and dialogue branches.

**Who rolls**: an explicit actor when the UI passes one, else the party member
with the highest effective skill who is not down. Passive checks (notice,
`entryCheck`) always use the best.

**Odds** are shown before the roll as a band: the success chance
(`min(100, max(0, target)) / 100`) mapped onto the universe's 3–5
`oddsBands` labels with uniform width. `previewCheck` returns the exact
chance too; combat shows it as a percentage.

**Growth** (if `settings.skillGrowth` and the skill `growsByUse`, never on
passive checks): a non-passive roll adds 1 experience, 2 on failure or
partial; the skill rises by one point when experience reaches
`max(1, floor(skill / 10))`, so a 50 needs five successes or three failures per
point. Logged as a `skill` entry.

## Clues

Visibility is `visibleIf`. A clue with `notice` gets one passive check per
visit (tracked in `noticedIn`, cleared on every location change): success →
`noticed`, partial → `glimpsed` (shown faintly with `glimpsedText` when
`settings.showGlimpsedClues`), failure → not shown at all. Leaving and coming
back gives another chance at the cost of travel time.

`interact` engages a clue: `describe` logs text and applies effects; `check`
rolls; `dialogue` and `combat` open the pending flow. A `choice` clue is a
menu: the UI renders `optionsView` and calls `choose`, which pays the clue's
and the option's time, runs the option's check if any, then applies the
option's own effects. A clue is **resolved** (shown as a check mark, no longer
clickable unless `repeatable`) after a describe, an effects-only option, a
successful check, or when its dialogue ends. A failed check leaves it open.

## Time, acts and endings

Time advances only through actions (`costMinutes`, exits, `passTime`). After
every change `settle` brings derived state up to date, repeating until nothing
more fires:

1. **Timed events** whose `atMinute` has passed fire once, in content order,
   if their condition holds at that moment (otherwise they are consumed).
2. **Act completion**: when all goals of the current act hold (`counter` via
   `progressGoal`, `flag`, `reach` via `visited`), `onComplete` runs and the
   first `next` branch whose condition holds becomes the current act; its intro
   is logged.
3. **Deadline**: an incomplete act whose `deadlineMinute` has passed runs
   `onDeadline` once.
4. **Notice checks** for the current location, **perks** whose `requirement`
   became true (granted with their abilities and effects), and **party defeat**.

`endScenario` sets `state.ending`, clears any pending flow and applies the
ending's effects; every action refuses afterwards.

## Campaigns

A game started with `campaignId` belongs to a campaign. Once the scenario has
ended, `nextScenario(campaign, ctx, state)` evaluates the `next` branches of
the campaign node for the running scenario against the final state and returns
the next scenario id with its `restBefore`, or undefined when the campaign is
over. `continueCampaign(nextCtx, state, { rest })` then builds the state of the
next scenario: the party is carried over as it is (attributes, skills and
their experience, perks, abilities, inventory, counters, traumas), story flags
and party counters too, and the finished scenario is appended to
`state.history` with its ending and duration. Scene- and scenario-long
conditions end; a rest also heals `rest` conditions and refills every
resource, and without one a depleted resource is left at one so nobody starts
down. The new log opens with the first act's intro, as `start` does. The
party must fit the next scenario's `partySize` and the universe must match.

## Resources, defeat and traumas

`changeResource` clamps to `0..max`. When a resource with `onDepleted` other
than `nothing` hits zero the character goes `down` and receives the resource's
`traumaCondition` (its `resourceMaxDelta` lowers the maximum permanently).
Down characters do not roll and are skipped as actors. If nobody is standing
outside combat, the scenario ends with the first ending whose outcome is
`failure` (a warning is logged when there is none). Conditions with duration
`scene` end on every location change; `rest` and `scenario` durations wait for
the rest and campaign steps.

## Random events

Between two places, `travel` rolls a percent against the exit's `eventChance`
(default 20 between places, 0 inside a building). On a hit it draws from the
universe deck by weight, keeping events whose `triggers` include `travel`,
whose condition holds and which the scenario does not `exclude`. `describe`
and `check` events resolve immediately; a `choice` event becomes
`pending: { type: 'event' }` and blocks other actions until `choose` is
called with `{ event }`.

## Pending flows

`state.pending` holds the one thing the player must finish first: a
`dialogue` (current node; `dialogueChoose` follows `next` or, after a failed
check, `nextOnFailure`), a `trade`, an `event` (above) or a `combat` (below). Every other
action refuses while something is pending.

A `trade` (`trade.ts`) is a merchant's shop held open: `tradeView` lists the goods and the
party's packs with what the merchant gives for each, `tradeQuote(basket)` prices a basket and
names what stands in its way (stock, the party's money, the merchant's purse, a thing the
merchant does not take), `trade(basket, to?)` strikes the deal whole or refuses it, and
`leaveTrade` goes back to the dialogue node the trade was opened from, or out to the room.
A basket's balance is the only rounded figure. `state.merchants` keeps each merchant's purse
and sales for the scenario.

## Combat

Turn-based, without positions. `startCombat` (from a clue, an effect or an
event) sets the combat's environment modifiers and builds `state.combat`:
enemy instances (`cultist-1`, `cultist-2`…, each with its own health) and a
turn order by initiative. Everybody rolls once as the fight starts: d10 plus a
tenth (rounded down) of the universe's `combat.initiativeAttribute` for a party
member (50 when the universe names none), of `speed` for an enemy. Higher goes
first; on a tie a party member goes before an enemy, then whoever was listed
earlier. The order holds to the end of the fight and the rolls are kept in
`state.combat.initiative` (the order row shows them as a tooltip). There is no
surprise and no ambush yet. A fight's enemy group may set `health` to give its
enemies another health than the enemy's own, for that fight only.

The player controls every party member. An enemy's turn is an action of its own:
when `combatView().enemyTurn` is set (and `actor` is not), `combatEnemyTurn()`
plays it and passes the turn on, so the screen can stop on each enemy.
`combatEnemyTurns()` plays them until a party member is up, for tests and
headless play. The enemy picks at random among the attacks it can use: one that
fires rounds (`ammo`) is out once `EnemyState.spent` reaches its count, and a
`fallback` attack is picked only when nothing else is left. An empty weapon with
a `reserve` is filled first: the enemy's turn is the reload (`combat` entry,
phase `reload`, `who` the enemy; `EnemyState.drawn` counts what left the
reserve). The shot that leaves nothing to reload from is logged with `empty`.
Rounds not fired, loaded and carried, join the enemy's loot.

Actions for the acting character, each ending the turn:

| Action | Rule |
|---|---|
| `combatAttack(target, weapon?)` | Check on the weapon's skill (equipped weapon, or the universe's `combat.unarmedSkill`); environment and passive modifiers apply. Damage by degree: critical ×2, success ×1, partial ½ (rounded down), failure and fumble 0; the target's armor is subtracted. |
| `combatReload(weapon?)` | Fills a worn weapon with `ammoMax` from the carried rounds of its `ammo` type; refused when it is full or nothing is left. Costs the turn. A shot by `combatAttack` uses one round (loaded, or from the stack for a weapon without `ammoMax`) and is refused without one; recoverable rounds that missed return after a victory. `initCombat` loads every worn weapon first. |
| `combatGuard()` | Attacks against the character get `combat.guardModifier` (−20) until their next turn. |
| `combatUseItem(item, target?)` | Consumable on a party member. |
| `combatAbility(ability, target?)` | Pays the ability's resource costs, applies its effects (and script). `useAbility` does the same outside combat. |
| `combatFlee()` | Refused in a `mandatory` fight. Check on `combat.fleeSkill` with the worst `fleeModifier` among standing enemies; without a flee skill it always succeeds. Success ends the fight with `onFlee`; failure gives the most agile enemy a free attack and the turn passes. |

Enemy turns (`combatEnemyTurn`): a random standing target, a random attack of the enemy, then a
roll against `chance` + environment (+ guard). Degrees as above; physical
damage (the universe's `primaryResource`) is reduced by the target's equipped
armor, other resources are not. A hit applies the attack's `inflicts`
condition. When the order wraps, the round counter increases and
`minutesPerRound` pass through the normal time pipeline, so timed events and
deadlines can end a scenario mid-fight.

The fight ends when every enemy is down (**victory**: `countsAs` counters
were incremented as each enemy fell, the clue that started it is resolved,
`onVictory` runs) or every party member is down
(**defeat**: `onDefeat`), or on a successful flee. Conditions with duration
`scene` end with the fight; the environment is cleared. Attack checks grow
skills like any other.

What a fight leaves (`remains.ts`): after a victory every enemy, after a flight
those already down, has its `loot` rolled. A kind with `remains` stays in the
room as a `RemainsState` in `state.remains` (one per fallen enemy, with where
it lies, the place the fight gives it or one along the floor, and what it
carried; a game saved before 2026-12-30 may hold one per kind with a `count`); a kind without leaves nothing and,
after a victory, its loot goes to the first standing member. Recoverable rounds
that missed return after a victory. `combatAttack(target, weapon?, flat)` with `flat`
strikes with the flat: the damage is added to the enemy's `shadow` instead of
taken from its health; an enemy whose shadow is more than its health is knocked
out (`out`, `down`, log phase `enemy-out`) and after a victory lies in the room
as a remains with `alive: 'out'`, its health and shadow. Its one clue,
`<id>-fate`, is a choice whose options carry the effect `enemyFate` (`bind`,
`kill`, `leave`; `decideFate` in `remains.ts`); `enterLocation` removes those
left or undecided from the room the party leaves. The last entry is `aftermath` (result,
rounds, who fell, the remains left, what was picked up), which the screen after
the fight is told from. `locationView` adds each remains of the current location
as an area (`AreaView.remains`) and its clues (the kind's, the fight's, and
"search") as ordinary clues with `source: 'universe' | 'scenario'` for their
images; `findClue` resolves a clue id whether the scenario wrote it or remains
carry it, so `interact`, `choose` and the casebook treat both alike.

`combatView` gives the screen the order, enemies with per-weapon previews
(exact chance and damage after armor), usable items and abilities, and the
flee preview.

## Loading and cache

Design bible 10 "Loading and cache" has the rules; this is where they live.

- `apps/game/scripts/fingerprint.mjs` runs after the build (`postbuild`): every picture and sound
  under `content/` and `sfx/` of the built game is copied to `m/<hash>/<name>` and listed in
  `asset-map.json`. `apps/game/public/_headers` marks `/m/*` as immutable for a year.
- `content/assets.ts`: `loadAssetMap()` reads the map before the first screen (an app
  initializer), `served(url)` turns a plain address into the fingerprinted one. Every address of
  a media file goes through it (`assetUrl`, `sceneUrl`, the narrator, the effects). The dev server
  has no map and serves plain addresses.
- `preload/asset-walk.ts`: `needsOf()` reads the loaded scenario as plain data and lists what a
  place needs: `first` (its painting, the acts' opening lines), `here` (its clues, and the
  dialogues, merchants, fights and enemies it names) and `near` (the places its exits lead to).
- `preload/preloader.service.ts`: plans on every change of place or language, fetches three
  files at a time into the browser's cache, and holds the first screen of a game (`waiting`,
  shown by the app root; the narrator's `before`) for `first`, at most `FIRST_SCREEN_WAIT_MS`.

To try the built game as it is served, with the headers: `npx wrangler dev` at the root after
`npm run build:web`.

## Saves

`GameState` is plain data, so a save is the state itself. `serializeState`
writes it as JSON; `deserializeState(ctx, text)` parses it back, checks the
shape (`bad-save`) and that it belongs to the loaded universe and scenario
(`wrong-content`); `summarizeState(ctx, state)` gives what a save slot shows
(scenario, act, location, clock, party resources, clues, ending, in combat,
campaign and the number of scenarios finished before). Saves from before
campaigns load with an empty history.

The Angular app keeps saves in the browser's IndexedDB (`SaveService`): one
autosave written after every successful action and three manual slots, each
stored with its summary. The main menu offers *Continue* (the autosave), the
slots with Save/Load/Delete, and export/import of a save as a JSON file.

## Scripts

`ScriptRegistry` maps ids to functions. A `{ script }` condition atom calls a
`ConditionScript` and gets a boolean; a `{ type: script }` effect calls an
`EffectScript` and applies the effects it returns. Scripts receive a read-only
context (state, actor, target, args) and never mutate state. An unregistered
condition script evaluates to false; an unregistered effect script logs a
warning.

## Developer console

A tool for testing: it puts the game into a wanted state without playing there. It is on in
a development build (`npm start`); in a built game `?dev=1` in the address turns it on for
that browser and `?dev=0` off again. Three ways in, one set of commands:

- **Quick start.** `/dev` or `/dev/<universe>` starts a game with the default party and goes
  straight to play, past the menu and character creation. Query: `campaign`, `scenario`,
  `party=a,b` (archetype ids, the first leads), `seed` (default `dev`, so two quick starts roll
  the same dice) and `do=line;line` (console lines run before the game shows), e.g.
  `/dev/lovecraft?do=goto general-store;money 20`. The default party is the campaign's own
  members, then its recommended ones, then the universe's archetypes up to the scenario's
  smallest party, all as written (`dev/dev-start-options.ts`).
- **The console.** The key left of 1 (`Backquote`, whatever the layout prints on it) opens a
  window over the lower part of the screen; the same key or Escape closes it. A command line
  with Tab completion and ↑/↓ history on the left; on the right the state as chips to click:
  acts, places, flags, clues, fights, dialogues, endings, and the party's resources.
- **Scripts.** `window.gameDev` (the name the sister games share, framework topic U29;
  `window.rpgDev` is the same object) has `run(line)`, `start(options)`, `state()`, `ids()` and
  `help()`; browser tests drive the game through it.

Most commands are content effects under a short name (`goto`, `time`, `flag`, `counter`, `clue`,
`goal`, `give`, `take`, `money`, `res`, `cond`, `uncond`, `talk`, `trade`, `fight`, `end`), and
`effect <json>` takes any effect or a list of them, checked by the content schema. So whatever
content can do, the console can do, and a new effect needs no console work. The rest reach
where effects do not: `act <id>` (makes an act current without completing the ones before),
`event <id>` (fires a random event), `heal`, `free` (drops the pending dialogue, event or
fight), `win` (ends the fight as won), `skill` / `attr <id> <value>`, and `roll <n> [n…]`,
which queues d100 results for the next checks and attacks (1 is the best roll, 100 the
worst; the dice themselves stay untouched). `@2` in front names the acting party member.
The app adds `start [universe] [campaign]`, `state`, `ids <kind>`, `help` and `clear`.
Ids are checked against the loaded content: a typo is an error naming the close matches, never
a silent no-op.

The commands live in the core (`dev.ts`): `parseDevCommand(ctx, state, line)` reads a line,
`runDevCommand(ctx, state, request)` returns a new state like any action, `completeDevCommand`
and `DEV_COMMANDS` feed completion and help. A state the console changed carries `state.dev`
(with the queued rolls); the save summary repeats it, so the save card and a badge in the
corner of the game say **DEV**. Such a game autosaves into its own slot (`autosave-dev`, listed
under Saved games once it exists), and a quick start is a developer game from its first
autosave on, so testing never replaces the player's autosave. A jump leaves the state as inconsistent as the commands made
it: after `act act-2` the flags of act 1 are still unset. Named checkpoints in content (a
place plus the effects that level the state) are the planned answer, not built yet.

## Tests

`packages/core/test` covers the RNG, degree thresholds, odds bands, character
creation and modifiers, condition semantics, growth, knock-down and traumas,
combat (order, attacks by degree and armor, enemy hits, guard, items and
abilities, flee, victory, defeat, deadline mid-fight), save round trips, and plays the example
scenario to its good ending with forced dice
(`force(state, ...predicates)` searches for an RNG state whose next rolls
satisfy the predicates). Further cases cover failed and fumbled lockpicking,
glimpsed and missed clues, timed events and the deadline, a drawn travel event
and consumables. `dev.test.ts` covers the developer console: parsing, the
refusal of unknown ids, completion, the dev mark and a queued roll deciding a check.

```powershell
npm test -w @rpg-engine/core
```
