---
game: rpg-engine
universe: drift
framework_version: 0.3.0
status: draft            # draft | calibrated | stable
last_updated: 2026-12-06
---

# Design bible: Silent Orbit (drift)

Hard sci-fi survival aboard a derelict orbital station: no magic, no monsters, only vacuum, machines and what the crew left behind. A trained crew with exact odds, no sanity, no skill growth, mass in kilograms. Campaign: *Cold Start* (scenario *Dead Signal*). The narrator is the station system: a calm synthetic voice giving status reports in numbers and units.

This is the **universe layer** of the rpg-engine bible (see [the engine README](../../README.md)
for the split). It is a complete skin: visual style, palette, icons, theme values, audio and
canon. Screen layout, behaviour, input and accessibility are the engine's and are not decided
here. Content: `content/universes/drift/`.

## Chapters

| # | Chapter | State |
| --- | --- | --- |
| 00 | [Overview](00-overview.md): vision, mood, lineage, references, anti-references | draft |
| 01 | [Visual style](01-visual-style.md): stylization, rendering, light, materials, characters, environments | draft |
| 02 | [Colour](02-color.md): palette, values for the engine's semantic roles | draft |
| 03 | [Asset types](03-asset-types.md): composition and background overrides per type | draft |
| 04 | [Iconography](04-iconography.md): attribute, skill and status icons | draft |
| 05 | [UI visual](05-ui-visual.md): theme: typography, surfaces, frames, control looks | draft |
| 11 | [Audio](11-audio.md): music, ambience, sound effects, UI sounds, voice, mix | draft |

Machine-readable half: [`tokens.yaml`](tokens.yaml) (the theme contract keys named in the engine
README; this universe has no mental resource, so `color.semantic.mental` is omitted), [`style-block.md`](style-block.md), [`audio-style-block.md`](audio-style-block.md).

## Topic states

Universe-owned topics from `framework/checklists/topics.md`. Engine topics are in the engine README.

| Topic | State |
| --- | --- |
| V01 Vision sentence and three mood words | draft |
| V02 Genre lineage, references, anti-references | draft |
| V04 Stylization level | draft |
| V05 Rendering technique | draft |
| V06 Light and atmosphere | draft |
| V07 Materials library | draft |
| V08 Characters | draft |
| V09 Creatures and enemies | draft |
| V10 Environments | draft |
| V11 Family resemblance test | draft |
| V12 Base palette | draft |
| V13 Illustration palette and saturation rule | draft |
| V14 Semantic colour values | draft |
| V15 Dark/light modes | draft |
| V17 Composition overrides per type | draft |
| V18 Icon families and construction | draft |
| V19 Icon states and backgrounds | draft |
| V20 Typography | draft |
| V21 Surfaces, frames, elevation, radius | draft |
| V22 Control looks and states | draft |
| V23 Illustration meets UI | draft |
| V24 Decoration budget | draft |
| V25 Empty, loading, error visuals | draft |
| A01–A09 Audio vision, legal, music, states, loops, ambience, SFX, UI sounds, voice | draft |
| A13 Audio asset canon | draft |
| A14 Audio calibration round | draft |
| P02 Style block dated | draft |
| P09 Calibration round done | draft |
| P11 Per-type style exceptions | draft |

## Canon

[`canon/`](canon/README.md): `style/` holds the calibration winners (one per asset type) with
their `.gen.json`; `audio/` the audio winners and one voice sample per speaker.
