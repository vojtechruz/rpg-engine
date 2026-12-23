---
game: rpg-engine
framework_version: 0.10.0
status: calibrated       # draft | calibrated | stable; engine layer decided and both universes calibrated 2026-12-06, audio on paper, living stills decided on paper 2026-12-07
last_updated: 2026-12-11
---

# Design bible: rpg-engine

rpg-engine is a web game in the spirit of pen-and-paper RPGs: a reusable core (skill checks
with visible odds, clues, a party, inventory, combat, a map, an optional AI narrator) into which
**universes** and their campaigns are plugged as YAML. The player should feel they are reading
a gamebook run by a fair game master: every action is a button, every check is explained, and
the look, sound and voice change completely with the universe while the controls stay the same.
Everything in this folder follows the [design-bible-framework](framework/README.md).

## One engine, many skins

The framework assumes one bible per game. rpg-engine has one engine and several universes
that must look and sound like different games, so the bible is split in two layers:

| Layer | Path | Owns |
| --- | --- | --- |
| Engine | `docs/design-bible/` (this folder) | platform and audience, legal, the **asset types** the UI renders, the **semantic colour roles** and **theme contract** (names, not values), the UI icon family, control structure, UX layout, UX behaviour, input, accessibility and motion, audio mix and platform, production rules, generation records |
| Universe | `docs/design-bible/universes/<id>/` | vision and mood, references, visual style, palette and semantic colour **values**, per-type composition overrides, attribute/skill/status icons, theme values (type, surfaces, frames, control looks), audio direction, canon images and sounds |

A universe bible is a complete skin: it fills its own `tokens.yaml`, `style-block.md`,
`audio-style-block.md` and `canon/`. The engine chapters say which decisions a universe may not
change (zones, navigation, feedback hierarchy, input) and which it must provide (the theme
contract below). The app reads a universe's theme tokens into CSS variables when it loads the
universe (the theme loader: `apps/game/scripts/build-themes.ts` checks every universe
`tokens.yaml` against the contract at build time, merges `controls` over the engine defaults
and bundles the `@fontsource` packages of `typography.sources`; `ThemeService` applies the
result to the document root); the wireframe look in `apps/game/src/styles.scss` is the
fallback for a universe without a bible. The engine has no style block and no canon of its own.

This split is a candidate for the framework (`process/propagation.md`): "a game with
pluggable settings" as a layout option for the template.

### Universes

| Universe | Bible | Status |
| --- | --- | --- |
| lovecraft (Shadows over Kingsport) | [universes/lovecraft/](universes/lovecraft/README.md) | calibrated (visual round 3, 2026-12-06; audio decided on paper, calibration deferred); first full asset round 2026-12-07 (portraits, enemies, items, icons, 19 locations, 3 NPC portraits) |
| drift (Silent Orbit) | [universes/drift/](universes/drift/README.md) | calibrated (visual round 1b, 2026-12-06; audio decided on paper, calibration deferred); first full asset round 2026-12-07 (portraits, enemies, items, icons, locations, map) |
| gaslight (Under the Gaslight) | [universes/gaslight/](universes/gaslight/README.md) | calibrated (2026-12-07, merged from `universe-explore`; content stub with the River Stair campaign; audio decided on paper, calibration deferred); first full asset round 2026-12-07 (portraits, enemies, items, icons, locations, map) |

### Theme contract

Every universe `tokens.yaml` provides these values; the engine never invents them
(machine form: `tokens.yaml -> theme_contract` here):

- `color.base`: background, surface, surface_raised, text, text_muted, primary, secondary, accent, border.
- `color.semantic`: positive, negative, neutral, info, success, warning, error;
  `health` (full, low, critical); `mental` (full, low, critical) when the universe has a mental
  resource, else omitted; `check` (critical, success, partial, failure, fumble) for check results
  in the log; `clue` (glimpsed, available, resolved) for hotspots.
- `color.illustration`: max_saturation, value_range, allowed_accents.
- `typography`: display, body, mono, scale, line_height, min_body.
- `radius`, `elevation`.
- `icons`: families and construction for the universe's attributes, skills and statuses (the UI
  icon family is the engine's).
- `audio`: the whole block (identity, states, UI sounds, voice); mix and platform are the engine's.
- Optional, with engine defaults: `controls` (hotspot, map node, resource bar, clock thresholds
  and roles, button heights, focus ring, placeholder, frames; see 05), `typography.sources`
  (font packages), `audio.layers` and `audio.ambience` (see 11).

Token names in the engine chapters refer to these keys; the values live in the universe.

## Chapters

| # | Chapter | Layer | State |
| --- | --- | --- | --- |
| 00 | [Overview](00-overview.md): audience, platform, scope, legal | engine (vision and mood per universe) | decided |
| 01 | [Visual style](01-visual-style.md) | universe | see universe bibles |
| 02 | [Colour](02-color.md): semantic roles | engine roles, universe values | decided (modes switch deferred) |
| 03 | [Asset types](03-asset-types.md): the types the UI renders, sizes, motion kinds | engine (composition overrides per universe) | decided (settle, layers, depth map deferred) |
| 04 | [Iconography](04-iconography.md): UI icon family | engine (stat/skill/status families per universe) | decided |
| 05 | [UI visual](05-ui-visual.md): control structure, states | engine structure, universe theme | decided |
| 06 | [UX layout](06-ux-layout.md): screen skeleton, zones, navigation, responsiveness | engine | decided (tablet and phone layouts deferred) |
| 07 | [UX behaviour](07-ux-behavior.md): dialogs, feedback, validation, tooltips, defaults | engine | decided (dialog component, pinned tooltips, help deferred) |
| 08 | [Input](08-input.md): keyboard, mouse, touch, drag and drop, focus | engine | decided (shortcuts and touch gestures deferred) |
| 09 | [Accessibility and motion](09-accessibility-motion.md): living stills, motion budget | engine | decided (live regions, text-size setting deferred) |
| 10 | [Production](10-production.md): prompts, records, naming, acceptance, motion production | engine (canon per universe) | decided |
| 11 | [Audio](11-audio.md): mix, platform, accessibility | engine; identity per universe | decided |

## Topic states

From `framework/checklists/topics.md`. Topics owned by a universe are marked *universe* here and
get their state in the universe README.

| Topic | Owner | State |
| --- | --- | --- |
| V01, V02 | universe | see universe bibles |
| V03 Legal | engine | decided, [00](00-overview.md) |
| V04–V11 | universe | see universe bibles |
| V12, V13 | universe | see universe bibles |
| V14 Semantic colours | engine roles / universe values | decided, [02](02-color.md) (rarity, damage types, factions n/a: not in the content model) |
| V15 Dark/light modes | engine | decided, [02](02-color.md): one mode per universe; a switch deferred until a universe wants two |
| V16, V17 Asset types | engine (composition per universe) | decided, [03](03-asset-types.md), [10](10-production.md) |
| V18, V19 Iconography | engine UI family / universe families | decided, [04](04-iconography.md); V19a inline placement (framework 0.7.0) not reviewed yet |
| V20 Typography | engine slots / universe faces | decided, [05](05-ui-visual.md) |
| V21–V23 Surfaces, controls, illustration meets UI | engine structure / universe theme | decided, [05](05-ui-visual.md) |
| V24 Spacing and decoration budget | engine | decided, [05](05-ui-visual.md) |
| V25 Empty, loading, error visuals | engine structure / universe theme | decided, [05](05-ui-visual.md) |
| V26 Scene paintings behind panel screens | engine / universe pools | decided, [03](03-asset-types.md) (origin of the framework topic) |
| V27 Living stills | engine kinds / universe video locations | decided, [03](03-asset-types.md), [09](09-accessibility-motion.md): shader ambience on every scene and location still, video loops on the title pool and locations a universe names (none named yet), portraits still; settle, layers and depth map deferred |
| V28 UI scale | engine | decided (origin), [05](05-ui-visual.md): rem sizes, 1920 px wide = 1:1, root font size clamped 1x to 1.75x, Settings override auto / 100-175 % |
| V29 Focus scenes | engine + universe | decided, [03](03-asset-types.md): `ability_scene` (attributes and skills, 2026-12-09) and `item_scene` (2026-12-16) take the portrait's place on the creation stage and the sheet while in focus; the anonymous figure from behind, the lower left corner for the medallion, icon first |
| V30 Location marks | universe | decided (origin), [03](03-asset-types.md), [06](06-ux-layout.md): `hotspot_mark`, a brass plaque per kind (clue, area), greyed whole when spent (2026-12-16; the motif on a dark disc tried and set aside 2026-12-17) |
| U01 Screen skeleton | engine | decided, [06](06-ux-layout.md) |
| U02 Screen list | engine | decided, [06](06-ux-layout.md) |
| U03 Navigation, back, escape | engine | decided, [06](06-ux-layout.md) |
| U04 Modality | engine | decided, [06](06-ux-layout.md): nothing modal but confirmations |
| U05 Breakpoints | engine | decided, [06](06-ux-layout.md); tablet and phone deferred (trigger: first touch device to support) |
| U06 Density and persistence | engine | decided, [06](06-ux-layout.md) |
| U07 Dialog types | engine | decided on paper, [07](07-ux-behavior.md); component not built yet |
| U08 Default and destructive actions | engine | decided, [07](07-ux-behavior.md) |
| U09 Feedback hierarchy | engine | decided, [07](07-ux-behavior.md): log, no toasts |
| U10 Validation | engine | decided, [07](07-ux-behavior.md) |
| U11 Tooltips | engine | decided: own rich tooltip on topics, links between topics and pinning (phases 1 and 2, 2026-12-07); glossary screen without enemies and clues (phase 3, 2026-12-07) |
| U12 Undo vs confirmation | engine | decided, [07](07-ux-behavior.md): no undo |
| U13 Selection | engine | decided, [07](07-ux-behavior.md) |
| U14 Empty, loading, error behaviour | engine | decided, [07](07-ux-behavior.md) |
| U15 Save and autosave | engine | decided, [07](07-ux-behavior.md) |
| U16 Help | engine | deferred, [07](07-ux-behavior.md) (trigger: glossary) |
| U17 Primary input | engine | decided, [08](08-input.md) |
| U18 Keyboard | engine | decided, [08](08-input.md); Alt+digit shortcuts deferred until shown in the UI |
| U19 Mouse | engine | decided, [08](08-input.md) |
| U20 Drag and drop | engine | n/a, [08](08-input.md): buttons instead |
| U21 Touch | engine | decided targets, gestures deferred, [08](08-input.md) |
| U22 Text input | engine | decided, [08](08-input.md) |
| U23 Contrast and colour independence | engine | decided, [09](09-accessibility-motion.md) |
| U24 Text scaling | engine | decided (browser zoom), setting deferred, [09](09-accessibility-motion.md) |
| U25 Reduced motion and timing | engine | decided, [09](09-accessibility-motion.md) |
| U26 Screen readers | engine | decided scope; live regions deferred (trigger: first screen-reader test) |
| U27 Motion language | engine | decided, [09](09-accessibility-motion.md) |
| U28 Motion budget | engine | decided, [09](09-accessibility-motion.md): one decoding loop per screen, 1 MB per clip, VP9 + H.264, quality setting off/low/high (default high), tuned for desktop and one high-end Android device, reduced motion shows the poster or the still, still painted first and the clip crossfaded in; `tokens.yaml` -> `motion.living_stills` |
| U29 Developer console | engine | decided (origin), [08](08-input.md), [05](05-ui-visual.md) and `docs/engine.md` "Developer console": the shared convention of `framework/process/dev-console.md`; own commands are the content effects under short names, `act`, `event`, `skill`, `attr`; `roll` queues d100 results; checkpoints deferred (trigger: first jump that needs the flags of earlier acts) |
| U30 Equipment slots | engine + universe | decided, [06](06-ux-layout.md), content model "Equipment slots": hand, ranged weapon, armour, one item each, wearing a second puts the first into the pack, bought items fill free slots, the Kit step and the sheet as tiles with dashed empty slots and the universe's `slot` ghost icons ([04](04-iconography.md)), the content check reports kits wearing two items of one slot (2026-12-17) |
| U31 Ammunition | engine + universe | decided, [06](06-ux-layout.md), content model "Ammunition", after drd-game's A18: a bow shoots from the stack, a weapon with `ammoMax` holds rounds, reloading in combat costs the turn and every fight begins loaded; a missed round comes back after a won fight if the item says `recoverable` (arrows), bullets are spent; `reserve` rounds (silver) go last; enemies do not count; the attack, the fight log and the sheet's slot tile show the count, an empty weapon stays dimmed with why; packs in the shop, pieces in kits, a warning in the Kit step and the content check for a weapon with nothing to fire (2026-12-18) |
| A01–A09, A13, A14 | universe | see universe bibles |
| A10 Mix | engine | decided, [11](11-audio.md) |
| A11 Platform | engine | decided, [11](11-audio.md) |
| A12 Audio accessibility | engine | decided, [09](09-accessibility-motion.md), [11](11-audio.md) |
| P01 Tool, model, licence | engine | decided, [10](10-production.md) |
| P02 Style block | universe | see universe bibles (the engine has none) |
| P03 Prompt template | engine | decided, [10](10-production.md) |
| P04 Canon index | universe | see universe bibles |
| P05 Folders and naming | engine | decided, [10](10-production.md) |
| P06 Regeneration | engine | decided, [10](10-production.md) |
| P07 Acceptance | engine | decided, [10](10-production.md) |
| P08 Post-processing | engine | decided, [10](10-production.md) |
| P09 Calibration | universe | see universe bibles |
| P10 framework_version and adoption row | engine | decided: 0.10.0 (2026-12-23: P16 delivery, its origin here; 0.9.2 on 2026-12-21: a tool change with no topic, `generate_nb.py` for Nano Banana 3; 0.9.1 on 2026-12-20: likewise, `generate.py` sends `moderation: low`; 0.9.0 on 2026-12-18: U31 ammunition, built here the same day; 0.8.0 the same day: V29, V30 and U30, all three already built here; 0.7.2 on 2026-12-12; 0.7.2 is the U11 rule that only tooltips with somewhere to go have the pin, built the same day), row in `framework/adoption.md` |
| P11 Per-type exceptions | universe | see universe bibles |
| P12 Shipped format and size | engine | decided, [03](03-asset-types.md) (origin) |
| P13 Refusal wording | engine | decided, [10](10-production.md) (origin) |
| P14 Objects at decided positions | engine | decided, [10](10-production.md) (origin) |
| P15 Motion production | engine | decided, [10](10-production.md): fal.ai queue, Kling 2.6 Pro with the shipped still as first and last frame for loops, Kling 3.0 standard without end frame plus xfade for visible fire and water indoors, ffmpeg post-processing, record per the framework's *Motion* section; fal licence line marked unverified; `tokens.yaml` -> `production.motion` |
| P16 Delivery: loading and cache | engine | decided, [10](10-production.md) "Loading and cache" (origin): content-hash addresses served immutable, the place and its neighbours fetched ahead, a game's first screen and the narrator wait up to 6 s; no service worker yet (2026-12-23) |

## Known gaps between the bible and the app

Decisions above that the app does not implement yet, kept here so they are not mistaken for
decisions still open:

- no dialog component: deleting a save and dropping an item have no confirmation;
- no UI icon set: navigation and actions are text buttons;
- the theme loader reads only the contract: the extra `controls` keys both skins wrote before
  05 named the block (button looks, tag, tabs, toggle, clock ladder, decoration) are reported
  by the build and ignored until a universe moves them to the contract keys or the engine
  adopts them; hotspot `shape: pin | label` and `portrait_frame: ornament` render as the ring
  and the double line;
- no icon sheet cutter in `tools/`;
- the audio player does not exist (no base cue, layers or ambience); the optional `ambience:`
  field on locations and per-scenario clock thresholds are not in the content schema;
- no motion runtime (2026-12-07): no PixiJS ambience layer, no loop player, no quality
  setting on the settings screen, no motion assets generated yet; the universe
  `video_locations` lists are empty.

## Proposals from the universe skins

Both skins listed proposals for the engine layer at the end of their READMEs. Decided on
2026-12-06: themed controls and clock states ([05](05-ui-visual.md)), hotspot glyph ownership
([04](04-iconography.md)), fonts per universe ([05](05-ui-visual.md)), audio states, layers
and ambience ([11](11-audio.md)), voice line records, the alpha threshold, the icon cutter and
the refusal policy ([10](10-production.md)), map backgrounds as the `map` type
([03](03-asset-types.md)); the lovecraft narrator reference was reworded in its `universe.yaml`.

Candidates for the framework (`framework/process/propagation.md`), not yet proposed there:
the engine/universe split itself, an optional `controls` block in the template contract, the
extended audio state list with layers, a `music_layer` asset type, the alpha threshold as a
permitted post-processing step, and the `scene` asset type with the quiet-third rule
(2026-12-07; northward added the same type independently, which is the propagation trigger).

## Canon

Canon lives per universe in `universes/<id>/canon/`; the engine has no canon images of its own.
UI frames and controls are CSS, not images, unless a universe bible decides otherwise.

## Text for the game's CLAUDE.md

See the `## Design bible` section of the repository `CLAUDE.md`.
