---
game: rpg-engine
universe: drift
framework_version: 0.3.0
status: calibrated       # draft | calibrated | stable
last_updated: 2026-12-06
---

# Design bible: Silent Orbit (drift)

Hard sci-fi survival aboard a derelict orbital station: no magic, no monsters, only vacuum, machines and what the crew left behind. A trained crew with exact odds, no sanity, no skill growth, mass in kilograms. Campaign: *Cold Start* (scenario *Dead Signal*). The narrator is the station system: a calm synthetic voice giving status reports in numbers and units.

This is the **universe layer** of the rpg-engine bible (see [the engine README](../../README.md)
for the split). It is a complete skin: visual style, palette, icons, theme values, audio and
canon. Screen layout, behaviour, input and accessibility are the engine's and are not decided
here. Content: `content/universes/drift/`.

**Mood: cold · exact · quiet.** Style in one paragraph: a clean matte render in the manner of
an industrial-design visualisation, near-photoreal (3 of 10) with hard machined edges and no
brush or grain; one cool white key light from the upper left against blue-black shadow and one
small amber emergency light as a rim; pale scuffed alloy, dark polymer and grey webbing under
frost; nothing poses, the threat is a lit tool tip. Icons are flat filled placards: one motif, hard edges, one accent. The UI
is an instrument panel: hull-grey surfaces, 1 px seams, 2 px corners, no shadows, ice cyan for
"you can act here", signal orange for "this will cost you", every number in monospace with
its unit.

## Chapters

| # | Chapter | State |
| --- | --- | --- |
| 00 | [Overview](00-overview.md): vision, mood, lineage, references, anti-references, legal | decided |
| 01 | [Visual style](01-visual-style.md): stylization, rendering, light, materials, characters, environments | decided (calibration round 1, 2026-12-06) |
| 02 | [Colour](02-color.md): palette, values for the engine's semantic roles | decided |
| 03 | [Asset types](03-asset-types.md): composition and background overrides per type | decided |
| 04 | [Iconography](04-iconography.md): attribute, skill, status, resource, item-category and map-marker icons | decided (status sheet recalibrated in round 1b after the author's review; other families planned, produced on demand) |
| 05 | [UI visual](05-ui-visual.md): theme: typography, surfaces, frames, control looks | decided on paper from the UI mock; confirmed when the theme is built in `apps/game` |
| 11 | [Audio](11-audio.md): music, ambience, sound effects, UI sounds, voice, mix | decided on paper; audio calibration (A14) deferred |

Machine-readable half: [`tokens.yaml`](tokens.yaml) (every key of the theme contract in the
engine README; this universe has no mental resource, so `color.semantic.mental` is omitted, and
no rarity tiers, so `rarity` is omitted), [`style-block.md`](style-block.md) (dated, calibrated),
[`audio-style-block.md`](audio-style-block.md) (dated hypothesis).

## Topic states

Universe-owned topics from `framework/checklists/topics.md`. Engine topics are in the engine README.

| Topic | State |
| --- | --- |
| V01 Vision sentence and three mood words | decided, [00](00-overview.md) |
| V02 Genre lineage, references, anti-references | decided, [00](00-overview.md) (references described, no copies stored) |
| V04 Stylization level | decided, [01](01-visual-style.md): 3 of 10 |
| V05 Rendering technique | decided, [01](01-visual-style.md) |
| V06 Light and atmosphere | decided, [01](01-visual-style.md) |
| V07 Materials library | decided, [01](01-visual-style.md) (crops to `canon/materials/` when first needed; wood, leather, stone, water, fire, magic n/a) |
| V08 Characters | decided, [01](01-visual-style.md) |
| V09 Creatures and enemies | decided, [01](01-visual-style.md) (machines and people; no creatures) |
| V10 Environments | decided, [01](01-visual-style.md) |
| V11 Family resemblance test | decided, [01](01-visual-style.md) |
| V12 Base palette | decided, [02](02-color.md), `tokens.yaml` |
| V13 Illustration palette and saturation rule | decided, [02](02-color.md) |
| V14 Semantic colour values | decided, [02](02-color.md): positive/negative, feedback, health, check, clue; mental, rarity, damage types and factions n/a |
| V15 Dark/light modes | decided, [02](02-color.md): one dark mode, no light theme planned |
| V17 Composition overrides per type | decided, [03](03-asset-types.md), `tokens.yaml → asset_types` |
| V18 Icon families and construction | decided, [04](04-iconography.md) |
| V19 Icon states and backgrounds | decided, [04](04-iconography.md) |
| V20 Typography | decided, [05](05-ui-visual.md): IBM Plex Sans Condensed / IBM Plex Sans / IBM Plex Mono, tabular figures |
| V21 Surfaces, frames, elevation, radius | decided, [05](05-ui-visual.md) |
| V22 Control looks and states | decided, [05](05-ui-visual.md), `tokens.yaml → controls` |
| V23 Illustration meets UI | decided, [05](05-ui-visual.md) |
| V24 Decoration budget | decided, [05](05-ui-visual.md) (spacing scale is the engine's) |
| V25 Empty, loading, error visuals | decided, [05](05-ui-visual.md), `tokens.yaml → states` |
| A01 Audio vision | decided, [11](11-audio.md): sparse · metallic · steady, vacuum silent |
| A02 Audio legal | decided, [11](11-audio.md) |
| A03 Music identity | decided on paper, [11](11-audio.md), `audio-style-block.md` |
| A04 Music state map | decided on paper, [11](11-audio.md), `tokens.yaml → audio.states` (adds `deadline_low`) |
| A05 Loops and repetition | decided on paper, [11](11-audio.md) |
| A06 Ambience per location type | decided on paper, [11](11-audio.md) |
| A07 SFX families and material palette | decided on paper, [11](11-audio.md) |
| A08 UI sounds as feedback twins | decided on paper, [11](11-audio.md), `tokens.yaml → audio.ui_sounds` |
| A09 Voice | decided: station system narrator via ElevenLabs `eleven_v3`, qualities for choosing the voice in [11](11-audio.md); voice id deferred to the author |
| A13 Audio asset canon | decided (types, folders, records), [11](11-audio.md); `canon/audio/` empty until A14 |
| A14 Audio calibration round | deferred: trigger is a music and SFX generator chosen and the narrator voice id pinned; test set listed in [11](11-audio.md) |
| P02 Style block dated | decided, [style-block.md](style-block.md) |
| P09 Calibration round done | decided: round 1 of 2026-12-06 (14 requests, 13 images) plus round 1b for the icon sheet (3 variants), all at medium quality, winners in `canon/style/` |
| P11 Per-type style exceptions | decided: icons by an `EXCEPTION for icons` sentence inside the block, no other exception, [style-block.md](style-block.md), [04](04-iconography.md) |

Status **calibrated**: every visual topic is decided from the round-1 winners and the audio
chapter is decided on paper; `stable` needs the theme built in `apps/game`, the icon families
produced and the audio calibration round.

## Canon

[`canon/`](canon/README.md): `style/` holds the calibration winners (portrait, item, location,
enemy, status icon sheet, location UI mock) with their `.gen.json`; `audio/` the audio winners
and one voice sample per speaker, empty until A14.

## Proposals for the engine layer

Decided in the engine layer on 2026-12-06; see "Proposals from the universe skins" in the
[engine README](../../README.md). Kept here as the record of what this skin asked for.

Found while writing this skin; decided here only as far as the skin can, implemented nowhere.

1. **Clock states in the theme contract.** The deadline clock is a semantic surface (normal /
   low / critical). This skin maps it to `color.semantic.health.*` with thresholds 60 and
   30 min (`tokens.yaml → controls.clock_ladder`). The engine should define the clock states
   and thresholds (per scenario or per universe) and let a skin map colours to them, instead
   of each skin inventing a ladder.
2. **Resource bar style.** `controls.resource_bar: segmented | continuous` is a theme value the
   engine's bar component would need to read; drift wants segmented bars (one segment per
   point). Candidate for the theme contract.
3. **Hotspot look as a theme value.** `controls.hotspot` (diameter, stroke, colours per clue
   state, `glimpsed: hidden`) is where this skin decided the ring look; the engine's 05/06
   should name the hotspot as a themed control so skins can differ (ring vs pin vs label).
4. **Layered music states.** `audio.states` in the template is one cue per state; this universe
   needs added layers (`tension`, `deadline_low`) over the exploration cue and a
   `deadline_low` game state fired at thresholds. The engine's audio player should support
   vertical layering and expose the deadline thresholds; a music `layer` asset type is a
   framework propagation candidate.
5. **Voice line records.** `tools/narrator-tts` already writes `manifest.json` (provider, hash,
   text, date) next to the scenario's `audio/<lang>/`. The engine's 10 should either accept the
   manifest as the generation record for `voice_line` or map it to the framework's `.gen.json`
   audio fields, so the universe does not keep two records per line.
6. **Fonts per universe.** Each skin names its own faces (`typography.sources: fontsource`);
   the engine decides how universe fonts are bundled and swapped on universe load.
7. **Icon sheet cutting.** The engine needs one script that cuts a 3 × 2 sheet into
   `icon-<family>-<subject>.png` tiles (drd-game has one in its web app); both skins will use it.
8. **Alpha fringe cleanup for icons.** The image model leaves a faint low-alpha fringe outside
   transparent shapes (measured in round 1b). The engine's 10 should allow an alpha threshold
   at icon cut time as a permitted post-processing step and the sheet cutter should apply it.
9. **Safety-filter note for production.** Weapon prompts can be refused by the image API
   (one refusal in this round). The engine's 10 should record the retry policy: describe the
   object as equipment with its tool-like details, never add realism words, keep the record.
