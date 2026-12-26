# Specification: web-based pen-and-paper RPG

Status: output of the initial brainstorming, 2026-12-04. This document is the
source of truth for the concept and scope. It is updated as implementation
proceeds.

## 1. Vision

A computer game that plays like a pen-and-paper RPG at the table: the player
leads a small party through a scenario made of locations and encounters,
investigates, makes decisions, tests skills, fights, and the characters grow
over time. Inspirations: Arkham Horror: The Card Game (scenarios, acts,
investigation, trauma), Fallout (skills 1 to 100), Morrowind (skills grow by
use), Call of Cthulhu (d100 with modifiers), the narrator of Darkest Dungeon,
gamebooks.

The game is also a **framework**: the core is world-agnostic, and universes and
scenarios plug into it. This makes content both hand-written and AI-generated
against a fixed schema.

Target audience: the author and friends. Publishing is possible later, so the
first universe must be replaceable with another world without touching the
core. The first universe is **Lovecraftian in inspiration**, not tied to Arkham
Horror's specific setting, names or licensed material.

## 2. Layers

| Layer | Contains | Example |
|---|---|---|
| **Framework (core + UI)** | Game state, rules, skill check, combat, time, inventory, growth, saves, generic UI components | d100 skill check, turn-based combat, location tree |
| **Universe** | Names and lists: attributes, skills, resources, conditions, perks, items, enemies, archetypes, visual style, narrator voice | Lovecraftian: Sanity, Occultism, Deep One, Investigator archetype |
| **Scenario / campaign** | A concrete story: acts, locations, clues, events, NPCs, fights, endings | "The Missing Scholar", 2 acts, 7 locations |

Rule: the core knows only generic concepts (value, test against difficulty,
consumable resource, condition, counter). Nothing in the core may be called
Sanity or Pistol.

## 3. Game loop

### 3.1 Campaign

- A campaign is a graph of scenarios. After finishing a scenario, the outcome
  and decisions select the next one (branching as in Arkham: after scenario 1
  the player goes to 2 or 3).
- The party and its state (skills, perks, inventory, traumas, story flags)
  carries over between scenarios. Character progression is the main source of
  fun.
- No levels. Progression is skill growth by use plus perks.

### 3.2 Scenario

- A scenario has acts. An act has a goal (find 3 clues, reach a place, survive
  until morning). Reaching the goal advances to the next act; acts may branch.
- Within an act the player moves freely between available locations.
- The scenario defines endings: success, partial success, failure, and their
  impact on the campaign (flags, rewards, traumas).

### 3.3 Locations

Locations form a two-level tree:

- **Act map** (town, region): moving between places is fast travel, costs time
  and may trigger a random event.
- **Place** (house, cave): has rooms, moved between directly without a map, as
  in an adventure game.

Each location has an image, a description, a list of clues (hotspots), exits
and optional entry conditions.

### 3.4 Time and pressure

Time is the main generic pressure mechanism.

- Every action has a cost in time units (examine a clue, travel, study in the
  library, shop, interrogate).
- A scenario or act has a time budget (e.g. one day) and timed events ("at
  8 pm X happens"). The player decides how to spend the time.
- Arkham's doom counter is a special case: time ticking per round.
- A scenario may add local pressure: a chase, an escape, getting somewhere in
  time. A chase is a separate encounter type with accelerated time.

### 3.5 Defeat and failure

- **Soft defeat** (default): the character falls unconscious and receives a
  physical or mental trauma (permanent penalty, negative trait). The scenario
  continues or ends with a worse variant.
- **Hard defeat**: end of the campaign. Only where the scenario explicitly
  defines it (death of the main character, catastrophic failure).
- A companion may leave or die permanently according to the scenario.

## 4. Characters and party

### 4.1 Party

- The party has 1 to 4 characters. The framework also supports a single
  character.
- All characters share the same data structure. They differ only in a flag for
  who controls them (player vs. story) and the main-character role. An NPC
  companion can become fully controlled at any time and vice versa.
- The **main character** is special only in the story (their death is a hard
  defeat). Otherwise equal.
- **Investigation:** a skill check is performed automatically by the character
  with the highest skill; the player sees it ("Petra tries to decipher the
  runes, Occultism 65%") and may pick another character manually, e.g. to
  train their skill.
- **Companion comments:** the character with the highest skill notices
  something and says so. Technically a clue with a visibility condition and a
  speaker.
- **Combat:** the player controls all party members. No autopilot.

### 4.2 No classes, archetypes instead

- No classes. A character is defined by the distribution of skills and perks.
- **Archetypes** (investigator, fighter, mystic...) are predefined skill
  distributions, starting perks and equipment. The player may take an
  archetype or build a custom character (point allocation).
- A universe may give characters a **background** (a child of the street, a
  sergeant of a colonial regiment): one per character, with bonuses and
  something points cannot buy, then a few small perks. In such a universe an
  archetype is a custom character filled in beforehand, by the same rules,
  not a separate kind of build (gaslight, 2026-12-25).
- Archetypes belong to the universe, not the core.

### 4.3 What a character has

| Part | Description | Core / universe |
|---|---|---|
| Attributes | A few base values (strength, will...) | core: numeric value; universe: list |
| Skills | Value 1 to 100, tested | core: mechanic; universe: list |
| Resources | Consumables: health, sanity, mana... | core: resource with min/max; universe: list |
| Conditions | Wounded, shaken, poisoned, trauma | core: condition with effects (modifiers); universe: list |
| Perks | Permanent advantages gained by meeting a condition | core: condition → effect; universe: list |
| Abilities | Active actions (spell, special attack) | core: action with a cost; universe: list |
| Inventory | Items, equipment, weapons | core: slots, weight optional; universe: items |
| Counters | Statistics for perks (vampires killed, books read) | core |
| Flags | Story flags (knows the secret, angered the police) | core |

### 4.4 Skill check

A single place in the code through which every test passes. It is also where
skill growth is computed.

```
target = skill value + sum of modifiers
roll   = d100
result by roll vs. target
```

- Modifiers are named and the player sees the breakdown:
  Firearms 50, darkness −25, close range +10, moving target −10 → 25%.
- Sources of modifiers: difficulty from content, character conditions, perks,
  equipment, environment, abilities of party members.
- **Degrees of success:** critical success (roll ≤ target/5), success, partial
  success (optional, just above target), failure, fumble (roll ≥ 96 or per
  universe). Content may react differently to each degree.
- Randomness comes from a seeded generator so the game is deterministic and
  replays/tests are reproducible.
- Optionally a check without randomness (plain comparison) for passive
  noticing of clues.

### 4.5 Growth and perks

- **Growth by use:** every check writes experience into the tested skill, on
  success and on failure (different amounts). Combat trains combat skills,
  investigation trains investigative ones. The curve slows as the value grows.
- **Perks** are a generic "condition → reward" mechanism. The condition may be
  a counter (10 vampires killed → Vampire Slayer), a skill value (Occultism
  70), a scenario event (read the forbidden book), or a combination. The
  reward: a modifier, a new ability, a new dialogue option, access somewhere.
- Concrete perks and growth curves are defined by the universe. The core only
  evaluates them.
- A universe-level toggle; a world without growth by use may turn it off.

## 5. Encounters and investigation

### 5.1 Clues (hotspots)

A location has an image with predefined clues marked by a question mark. This
is not pixel hunting; clues are visible if their condition is met.

A clue has:

- a position on the image (or just an order in a list when there is no image),
- a visibility condition (always / skill ≥ X / has item / has flag / another
  clue discovered),
- a type: description only (flavor), skill check, choice of several actions,
  dialogue, transition, combat, item pickup,
- outcomes per degree of success (text, state change, revealing further clues,
  advancing the act goal),
- a time cost,
- whether it is one-shot or repeatable.

**Noticing clues** uses the degree of success of a passive (no-roll or
hidden-roll) check, so a hotspot has three states:

- **Not noticed:** failed by a lot. Nothing is shown; the clue does not exist
  for the party.
- **Glimpsed:** failed by a little (within the partial band). A faint hotspot
  appears with a vague text ("ancient runes, but you cannot make sense of
  them"). The party knows something is there and can try again later with a
  better character, item or perk.
- **Noticed:** success. The full hotspot and its actions.

Whether glimpsed hotspots are shown at all is a universe-level setting.

### 5.2 Multiple paths to a goal

A rule for content authors and for the AI prompt:

- **Whatever blocks progress** must have at least two solutions with different
  consequences. A chest: lockpicking (skill), breaking it (damages contents or
  weapon), a spell (resource), a key (find it, steal it, kill the guard →
  suspicion).
- **Whatever is only a bonus** may reward a single approach. Knowledge of runes
  reveals a lead another player will never see. That is fine.
- Consequences are ordinary state changes (flags, resources, time,
  conditions), nothing special in the core.

### 5.3 Dialogues and NPCs

- An NPC is a clue of type dialogue. A dialogue is a simple tree of nodes with
  choices; a choice may have a condition, a skill check (persuade, intimidate,
  bribe) and consequences.
- Full dialogue trees as in large RPGs are not the goal. Short, with
  consequences.

### 5.4 Random events

- Random events (the equivalent of mythos cards) are drawn from a deck defined
  by the universe and the scenario, with weights and conditions.
- Triggered on fast travel, passage of time, or by the scenario.
- They are the first candidate for just-in-time AI generation (see 7.3).

### 5.5 Showing the odds

- **Investigation and story checks:** the UI does not show exact percentages
  or the modifier breakdown before the attempt. It shows a band (3 to 5
  levels, e.g. very unlikely, unlikely, even, likely, almost certain) with a
  color and a word. The exact breakdown is revealed after the roll.
- **Combat:** exact percentages and the breakdown are shown before the action,
  because tactical decisions need them.
- Both are universe-level settings (band count, whether to show exact numbers),
  so a universe may choose full transparency or full mystery.

## 6. Combat

- Simple **turn-based combat without positions**. Initiative sets the order;
  party members and enemies alternate.
- Actions per turn: attack (weapon skill check with modifiers), guard/defend,
  use item, use ability, flee.
- End: one side falls, flees, or the scenario ends the fight (dialogue
  mid-fight, timed event).
- Combat output: wounds, spent resources, elapsed time, counters, loot.
- **Avoiding combat:** random encounters can always be escaped; fleeing is a
  skill check (agile monsters make it harder) and failure means an extra hit.
  Scenario fights are mandatory only where the scenario explicitly says so;
  otherwise the player must have an alternative (stealth, diplomacy, going
  around).
- Combat is a separate subsystem with a clear input (participants,
  environment) and output. It can later be replaced by a tactical version with
  positions without affecting the rest.

## 7. Content

### 7.1 Format

- Universes and scenarios are data files (YAML or JSON) validated by a schema
  (Zod). The schema is also the source of TypeScript types and part of the AI
  prompt.
- Content is separate from code; a new scenario does not require a build.
- Scenarios are written by hand first, so the schema is tuned on real content.
- Logic in content is declarative (conditions and effects as data). An optional
  script hook refers by id to TypeScript functions registered by the universe
  package; scripts return effects and never mutate state. Not used in the MVP.
- Details and decisions: `docs/content-model.md`.

### 7.2 AI generation ahead of time

- A separate tool (CLI), not part of the game. From the schema and a universe
  description it generates a scenario: acts, locations, clues, NPCs, events,
  texts, image prompts, narration texts.
- The output is validated by the schema and checked for playability (every act
  has a reachable goal, blocking obstacles have ≥ 2 solutions).
- A human may edit the output before including it.
- Built as `tools/scenario-gen` (see `docs/scenario-gen.md`): the universe,
  the content-model docs, the JSON schema and one finished scenario go into a
  cached prompt; Claude answers with the files; the loader's errors and lint
  warnings go back until the scenario loads. Image prompts are not generated
  yet.

### 7.3 Just-in-time generation (later, optional)

- Runtime generation for things where unpredictability is acceptable: random
  events, flavor texts, minor dialogues.
- Never for the backbone of a scenario. Must be switchable off and the game
  must work without it.

### 7.4 Images

- AI-generated: locations, portraits of characters and NPCs, enemies, items.
- Content carries a reference to the file (the prompt lives in the `.gen.json`
  next to it); the dashed placeholder frame stands in until the file exists.
- Clue positions on an image are defined after the image is generated (tool or
  by hand).
- Style, sizes, folders and generation records follow the design bible
  (`docs/design-bible/`): asset types and production rules in the engine layer,
  the style block and canon per universe.

### 7.5 Narrator (voice)

Inspired by the narrator of Darkest Dungeon and by a Dungeon Master reading
descriptions aloud.

- The narrator reads location descriptions, clue outcomes, event texts and key
  story beats. Short lines, not every piece of UI text.
- Audio is **AI-generated text-to-speech**, produced ahead of time together
  with the content (an audio file per narration line, referenced from the
  content file). Runtime TTS is a later option, in the same spirit as 7.3.
- Requirements: a deep, dramatic, slightly weary voice in the Darkest Dungeon
  style; **Czech support** with natural pronunciation is a must; the voice is a
  property of the universe (each world may have its own narrator).
- The narrator is optional: subtitles always, audio can be turned off, the game
  must be complete without it.
- Current state: the app plays the audio file a narration line references and,
  when there is none or it is missing, falls back to the browser's speech
  synthesis (Web Speech API) in the content language; the player picks the
  voice, rate and volume in Settings. The pre-generated voice is produced by
  `tools/narrator-tts` (see `docs/narrator-tts.md`): one file per line, cached
  by a hash of text and voice settings, with ElevenLabs, Google, Azure and
  Piper adapters; the provider choice follows `docs/tts-research.md`. All
  three shipped scenarios carry Czech and English recordings made with Piper
  (a keyless local baseline); audio fields hold one path per language, and the
  app plays a recording only in the language it was made in.
- Open: choice of TTS provider and voice. To be researched with a focus on
  Czech quality, voice-style control, cost and licensing for a public project.
  Candidates include ElevenLabs, OpenAI TTS, Azure Speech, Google Cloud TTS
  and open-source models; a short comparison on identical Czech sample lines
  is the first step.

### 7.6 Language

Code, documentation and commit messages are in English.

Content texts are localizable from the start (key → text per language); the
first content is in Czech.

The interface has its own dictionary (`apps/game/src/app/i18n/ui-strings.ts`):
English is the key set, every other language is a `Record<UiKey, string>`, so
a missing line fails the build. Templates use the `ui` pipe
(`'menu.continue' | ui`, `'menu.partyOf' | ui: { n: 2 }`), services call
`UiTextService.t`. The interface language is a setting of its own: unset, it
follows the content language when the interface speaks it and falls back to
English; the player can pin it (play Czech content with an English interface
or the other way round). Czech and English ship; a new language is one more
table.

### 7.7 Theme loader

The look of the app belongs to the universe: its design bible skin
(`docs/design-bible/universes/<id>/tokens.yaml`) fills the engine's theme
contract (colour roles, type faces and scale, radius, elevation, optional
`controls`). At build time `apps/game/scripts/build-themes.ts` (run with the
content sync before start, build and test) validates every skin against the
contract, fails the build naming a missing key, merges `controls` over the
engine defaults, copies the universe's `@fontsource` font files out of the
installed packages (no remote font CDN) and writes `themes/<id>.json` next to
the content. In the app `ThemeService` reacts to the loaded universe: it
fetches that file and sets the tokens as CSS custom properties and `data-*`
attributes on the document root and links the font stylesheets, so switching
the campaign on the menu switches the skin without a reload. `styles.scss`
holds the engine's control structure and reads only those properties; its
`:root` values are the grey wireframe, which a universe without a skin keeps.
The build also prints the colour pairs of a skin that miss the contrast ratios
of the bible (09); fixing them is the universe's decision.

## 8. Technology

- **TypeScript** everywhere.
- **Angular** for the UI (author's experience). Angular CLI now uses esbuild
  and Vite, tests run on Vitest; nothing else to choose.
- **Game core as a pure TS library** (a separate package in a monorepo) with no
  Angular dependency. All rules, state and state changes, deterministic
  randomness. Covered by unit tests.
- **Zod** for content schemas and derived types.
- **No backend** in the first phase: content as static files, saves in the
  browser (IndexedDB). Game state is serializable and state changes are
  explicit actions, so multiplayer and replays remain possible later.
- Platform: web, desktop and tablet. Mobile is out of scope for now.
- Hosting: static site on Cloudflare Workers (assets-only Worker, see README).
- Repository: public on GitHub.
- UI wireframes for the MVP screens: `docs/wireframes/` (low fidelity, six
  screens; see its README for the interactive canvas link).

## 9. Scope

### 9.1 MVP (first playable version)

- A party of 2 characters from archetypes (no character creation).
- One hand-written scenario: 2 acts, 6 to 8 locations on two levels (a map plus
  one place with rooms).
- Clues with question marks, visibility conditions, skill checks with
  modifiers and degrees of success, automatic choice of the best-skilled
  character.
- A time budget and at least one timed event.
- Simple turn-based combat, one mandatory and one optional fight.
- Inventory with a few items with modifiers; weight is optional per
  universe (`settings.carry`, built later).
- Scenario ending with an evaluation.
- Placeholder images, content in Czech, subtitles only (no narrator audio
  yet).
- Main menu with continue, new game, load (autosave plus manual slots in the
  browser) and basic settings.
- Content schema validated by Zod, scenario loaded from a file.

Out of MVP: campaign, skill growth, perks, character creation, NPC dialogues
beyond a single level of choices, random events, AI generation, generated
images, narrator audio, UI localization, multiplayer.

Status: the content pipeline, the Angular screens and the game core
(investigation, checks, time, acts, dialogues, random events, skill growth,
perks, traumas, turn-based combat, saves, campaigns with the party carried
between scenarios; see `docs/engine.md`) are in
place, as is the main menu with continue, autosave, three manual slots and
save export/import, and the settings screen (content language, narrator voice
via speech synthesis, saves). Some items listed as out of MVP (skill growth, perks, dialogues, random events)
came for free with the data model and are already implemented. A second
universe (`drift`, sci-fi) with a one-scenario campaign plays on the same core
and app; the menu picks the campaign.

### 9.2 Later stages (indicative order)

1. Skill growth by use, perks, counters.
2. Campaign: party carried between scenarios, branching. Done: the ending
   picks the next scenario, the party walks on with skills, items, traumas and
   flags; the example campaign has three scenarios (the old harbor, then the
   Order's archive).
3. Character creation and archetypes as universe data. Done: a name, point
   buy on top of the archetype within `settings.creation`, equipment kits.
4. Random events and decks.
5. AI scenario generation ahead of time (CLI), generated images. The scenario
   generator exists (`tools/scenario-gen`) and wrote the campaign's third
   scenario; every shipped universe and scenario has generated images
   (2026-12-07). The
   narrator audio pipeline exists and every shipped scenario has Piper
   recordings; what remains is the final voice (ElevenLabs) once a voice id is
   chosen.
6. A second universe as a test of the core's generality: done as the `drift` stub; a full second campaign is content work.
7. Dialogue trees, chases, richer combat.
8. Just-in-time generation, multiplayer.

### 9.3 Open points

- Localization depth beyond Czech and English (see 7.6): the interface
  dictionary is in place, more languages are content work.
- Main menu, save slots and settings: built. The first screen picks the
  universe; each universe has its own title screen (one of its title
  paintings behind a panel: continue, new campaign with the party pick,
  saved games with export/import, settings, change world), and the
  settings screen stands on one of its settings paintings (language,
  narrator toggle, voice, rate, volume, saves). The painting is drawn
  once per opening from `universe.yaml -> scenes`.
- TTS voice for the narrator: the research (`docs/tts-research.md`) points to
  ElevenLabs first; the voice id is still to be chosen after the listening
  test and recorded in `universe.yaml` under `narrator.tts`. Until then the
  shipped recordings come from Piper and are regenerated with one command.
- Development pace (affects how much generality to build up front).
- Project name (working title `rpg-engine`).

## 10. Glossary

| Term | Meaning |
|---|---|
| Framework / core | World-agnostic code: rules, state, UI components |
| Universe | A set of rules and content for one world |
| Campaign | A graph of scenarios with the party carried over |
| Scenario | One story with acts and endings |
| Act | A phase of a scenario with a goal and a set of locations |
| Location | A place on the map or a room; has an image and clues |
| Clue (hotspot) | An interactive element of a location marked by a question mark |
| Encounter | Generic term for a situation: clue, dialogue, combat, event |
| Skill check | A d100 test against a skill with modifiers |
| Modifier | A named shift of the check target |
| Resource | A consumable value (health, sanity) |
| Condition | A temporary or permanent effect on a character |
| Trauma | A permanent condition gained by defeat |
| Perk | A permanent advantage gained by meeting a condition |
| Flag | A story flag in the game state |
| Counter | A numeric statistic for perk conditions |
| Narrator | The voice reading descriptions and story beats |
