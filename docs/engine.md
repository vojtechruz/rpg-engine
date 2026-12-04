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
resolveCombat(ctx, state, result)             temporary stand-in for the combat subsystem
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

**Effective skill** = base skill + passive modifiers from status conditions,
perks and items (equipped items always, `carried: true` modifiers when merely
carried), each filtered by its optional `when` condition. The breakdown names
every source and the UI shows it before and after the roll.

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
chance too, for universes that show numbers in combat.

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
check, `nextOnFailure`), an `event` (above) or a `combat`. Combat is not
implemented yet: `startCombat` stores the pending combat and the environment
modifiers, and `resolveCombat(ctx, state, 'victory' | 'defeat' | 'flee')`
applies `onVictory`, `onDefeat` or `onFlee` so scenarios are playable end to
end. The combat subsystem will replace that one function.

## Scripts

`ScriptRegistry` maps ids to functions. A `{ script }` condition atom calls a
`ConditionScript` and gets a boolean; a `{ type: script }` effect calls an
`EffectScript` and applies the effects it returns. Scripts receive a read-only
context (state, actor, target, args) and never mutate state. An unregistered
condition script evaluates to false; an unregistered effect script logs a
warning.

## Tests

`packages/core/test` covers the RNG, degree thresholds, odds bands, character
creation and modifiers, condition semantics, growth, knock-down and traumas,
and plays the example scenario to its good ending with forced dice
(`force(state, ...predicates)` searches for an RNG state whose next rolls
satisfy the predicates). Further cases cover failed and fumbled lockpicking,
glimpsed and missed clues, timed events and the deadline, a drawn travel event
and consumables.

```powershell
npm test -w @rpg-engine/core
```
