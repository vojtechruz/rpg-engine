---
game: rpg-engine
framework_version: 0.3.0
status: draft            # draft | calibrated | stable
last_updated: 2026-12-06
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
| Engine | `docs/design-bible/` (this folder) | platform and audience, legal, the **asset types** the UI renders, the **semantic colour roles** and **theme contract** (names, not values), the UI icon family, control structure, UX layout, UX behaviour, input, accessibility and motion, production rules, generation records |
| Universe | `docs/design-bible/universes/<id>/` | vision and mood, references, visual style, palette and semantic colour **values**, per-type composition overrides, stat/skill/status icons, theme values (type, surfaces, frames, control looks), audio direction, canon images and sounds |

A universe bible is a complete skin: it fills its own `tokens.yaml`, `style-block.md`,
`audio-style-block.md` and `canon/`. The engine chapters say which decisions a universe may not
change (zones, navigation, feedback hierarchy, input) and which it must provide (the theme
contract below). The app reads a universe's theme tokens into CSS variables when it loads the
universe; the wireframe look in `apps/game/src/styles.scss` is the fallback for a universe
without a bible.

This split is a candidate for the framework (`process/propagation.md`): "a game with
pluggable settings" as a layout option for the template.

### Universes

| Universe | Bible | Status |
| --- | --- | --- |
| lovecraft (Shadows over Kingsport) | [universes/lovecraft/](universes/lovecraft/README.md) | draft |
| drift (Silent Orbit) | [universes/drift/](universes/drift/README.md) | draft |

### Theme contract

Every universe `tokens.yaml` provides these values; the engine never invents them:

- `color.base`: background, surface, surface_raised, text, text_muted, primary, secondary, accent, border.
- `color.semantic`: positive, negative, neutral, info, success, warning, error;
  `health` (full, low, critical); `mental` (full, low, critical) when the universe has a mental
  resource, else omitted; `check` (critical, success, partial, failure, fumble) for check results
  in the log; `clue` (glimpsed, available, resolved) for hotspots.
- `color.illustration`: max_saturation, value_range, allowed_accents.
- `typography`: display, body, mono, scale, line_height, min_body.
- `radius`, `elevation`.
- `icons`: families and construction for the universe's stats, skills and statuses (the UI icon
  family is the engine's).
- `audio`: the whole block.

Token names in the engine chapters below refer to these keys; the values live in the universe.

## Chapters

| # | Chapter | Layer | State |
| --- | --- | --- | --- |
| 00 | [Overview](00-overview.md): audience, platform, scope, legal | engine (vision and mood per universe) | draft |
| 01 | [Visual style](01-visual-style.md) | universe | see universe bibles |
| 02 | [Colour](02-color.md): semantic roles | engine roles, universe values | draft |
| 03 | [Asset types](03-asset-types.md): the types the UI renders, sizes | engine (composition overrides per universe) | draft |
| 04 | [Iconography](04-iconography.md): UI icon family | engine (stat/skill/status families per universe) | draft |
| 05 | [UI visual](05-ui-visual.md): control structure, states | engine structure, universe theme | draft |
| 06 | [UX layout](06-ux-layout.md): screen skeleton, zones, navigation, responsiveness | engine | draft |
| 07 | [UX behaviour](07-ux-behavior.md): dialogs, feedback, validation, tooltips, defaults | engine | draft |
| 08 | [Input](08-input.md): keyboard, mouse, touch, drag and drop, focus | engine | draft |
| 09 | [Accessibility and motion](09-accessibility-motion.md) | engine | draft |
| 10 | [Production](10-production.md): prompts, records, naming, acceptance | engine (canon per universe) | draft |
| 11 | [Audio](11-audio.md) | universe (mix and platform rules engine) | draft |

## Topic states

From `framework/checklists/topics.md`. Topics owned by a universe are marked *universe* here and
get their state in the universe README. The rest are filled in as the engine chapters are written.

| Topic | Owner | State |
| --- | --- | --- |
| V01, V02 | universe | see universe bibles |
| V03 Legal | engine | draft, [00](00-overview.md) |
| V04–V11 | universe | see universe bibles |
| V12, V13 | universe | see universe bibles |
| V14 Semantic colours | engine roles / universe values | draft, [02](02-color.md) |
| V15 Dark/light modes | universe | see universe bibles |
| V16, V17 Asset types | engine (composition per universe) | draft, [03](03-asset-types.md) |
| V18, V19 Iconography | engine UI family / universe families | draft, [04](04-iconography.md) |
| V20–V25 UI visual | engine structure / universe theme | draft, [05](05-ui-visual.md) |
| U01–U27 | engine | draft, [06](06-ux-layout.md)–[09](09-accessibility-motion.md) |
| A01–A09, A13, A14 | universe | see universe bibles |
| A10 Mix, A11 Platform, A12 Audio accessibility | engine | draft, [11](11-audio.md) |
| P01–P11 | engine (P09 calibration per universe) | draft, [10](10-production.md) |

## Canon

Canon lives per universe in `universes/<id>/canon/`; the engine has no canon images of its own.
UI frames and controls are CSS, not images, unless a universe bible decides otherwise.

## Text for the game's CLAUDE.md

See the `## Design bible` section of the repository `CLAUDE.md`.
