---
game: rpg-engine
universe: lovecraft
framework_version: 0.3.0
status: calibrated       # draft | calibrated | stable
last_updated: 2026-12-06
---

# Design bible: Shadows over Kingsport (lovecraft)

Investigative horror in the Lovecraft tradition: the 1920s, a small New England town, something beneath the surface. Investigators with health and sanity, odds shown as bands, clues that can be glimpsed before they are found, skills that grow. Campaign: *The Missing Scholar* (three scenarios). The narrator is a human voice: unhurried, literary, slightly archaic.

This is the **universe layer** of the rpg-engine bible (see [the engine README](../../README.md)
for the split). It is a complete skin: visual style, palette, icons, theme values, audio and
canon. Screen layout, behaviour, input and accessibility are the engine's and are not decided
here. Content: `content/universes/lovecraft/`.

**Mood: damp · hushed · wrong.** Style in one paragraph: a tinted charcoal and ink drawing on
grainy paper with a thin cold grey-blue wash, like a toned photographic print; one small warm
kerosene lamp from the lower left and cold fog from above; one cold grey-sepia tone family
with at most one small tide-green accent reserved for what does not belong; 1920s New England
drawn quietly, with one thing in every picture that is wrong. Icons are flat old-paper stamp
marks, one closed silhouette each. Calibrated on 2026-12-06 in three rounds (17 images, five
winners in `canon/style/`; round 3 redid the icon sheet after the author's feedback).

## Chapters

| # | Chapter | State |
| --- | --- | --- |
| 00 | [Overview](00-overview.md): vision, mood, lineage, references, anti-references | decided |
| 01 | [Visual style](01-visual-style.md): stylization, rendering, light, materials, characters, environments | decided (calibration rounds 1–2, 2026-12-06) |
| 02 | [Colour](02-color.md): palette, values for the engine's semantic roles | decided (light theme deferred) |
| 03 | [Asset types](03-asset-types.md): composition and background overrides per type | decided (`ui_mock` deferred) |
| 04 | [Iconography](04-iconography.md): attribute, skill and status icons | decided (status sheet recalibrated in round 3 after author feedback; other families follow its rules) |
| 05 | [UI visual](05-ui-visual.md): theme: typography, surfaces, frames, control looks | decided on paper (no themed screenshot yet) |
| 11 | [Audio](11-audio.md): music, ambience, sound effects, UI sounds, voice, mix | decided on paper; calibration (A14) deferred |

Machine-readable half: [`tokens.yaml`](tokens.yaml) (every theme-contract key of the engine
README, including `color.semantic.mental` for sanity, `check` and `clue`), [`style-block.md`](style-block.md) (dated, calibrated), [`audio-style-block.md`](audio-style-block.md) (dated hypothesis).

## Topic states

Universe-owned topics from `framework/checklists/topics.md`. Engine topics are in the engine README.

| Topic | State |
| --- | --- |
| V01 Vision sentence and three mood words | decided, [00](00-overview.md) |
| V02 Genre lineage, references, anti-references | decided, [00](00-overview.md) (references described in words, no copies stored) |
| V04 Stylization level | decided, [01](01-visual-style.md) |
| V05 Rendering technique | decided, [01](01-visual-style.md) |
| V06 Light and atmosphere | decided, [01](01-visual-style.md) |
| V07 Materials library | decided, [01](01-visual-style.md) (fire, bone, blood get crops when first needed) |
| V08 Characters | decided, [01](01-visual-style.md) |
| V09 Creatures and enemies | decided, [01](01-visual-style.md) |
| V10 Environments | decided, [01](01-visual-style.md) |
| V11 Family resemblance test | decided, [01](01-visual-style.md) |
| V12 Base palette | decided, [02](02-color.md), `tokens.yaml` |
| V13 Illustration palette and saturation rule | decided, [02](02-color.md) |
| V14 Semantic colour values | decided, [02](02-color.md) (rarity, damage types and factions n/a) |
| V15 Dark/light modes | decided, [02](02-color.md): one dark mode; light "case file" theme deferred until the engine's theme loader supports a second mode |
| V17 Composition overrides per type | decided, [03](03-asset-types.md) |
| V18 Icon families and construction | decided, [04](04-iconography.md) |
| V19 Icon states and backgrounds | decided, [04](04-iconography.md) |
| V20 Typography | decided, [05](05-ui-visual.md): Libre Caslon Text / Source Serif 4 / Courier Prime |
| V21 Surfaces, frames, elevation, radius | decided, [05](05-ui-visual.md) |
| V22 Control looks and states | decided on paper, [05](05-ui-visual.md); confirmed when the theme is applied in the app |
| V23 Illustration meets UI | decided, [05](05-ui-visual.md) |
| V24 Decoration budget | decided, [05](05-ui-visual.md) |
| V25 Empty, loading, error visuals | decided, [05](05-ui-visual.md) |
| A01 Audio vision | decided, [11](11-audio.md) |
| A02 Audio legal | decided, [11](11-audio.md) (generator licence recorded at the audio round) |
| A03 Music identity | decided on paper, [11](11-audio.md) |
| A04 Music state map | decided on paper, [11](11-audio.md) |
| A05 Loops and repetition | decided on paper, [11](11-audio.md) |
| A06 Ambience per location type | decided on paper, [11](11-audio.md) |
| A07 SFX families | decided on paper, [11](11-audio.md) |
| A08 UI sounds | decided on paper, [11](11-audio.md) |
| A09 Voice | decided, [11](11-audio.md); the ElevenLabs voice id is the author's listening test (what to listen for is in 11) |
| A13 Audio asset canon | decided: types, folders and records in [11](11-audio.md) and `tokens.yaml`; `canon/audio/` fills at the audio round |
| A14 Audio calibration round | deferred: trigger is an audio tool for music and effects (or a framework audio generator) and the chosen narrator voice id; test set listed in [11](11-audio.md) |
| P02 Style block dated | decided, [style-block.md](style-block.md) |
| P09 Calibration round done | decided: rounds 1–3 of 2026-12-06, 17 images (round 3: icon sheet only, three variants), winners in `canon/style/` |
| P11 Per-type style exceptions | decided: icons are stamp marks by an `EXCEPTION for icons` sentence inside the block; no other exception, [style-block.md](style-block.md), [04](04-iconography.md) |

Status **calibrated**: every visual topic is decided from the winners, the theme is on paper
and waits for the first themed screenshot; `stable` needs the audio round and that screenshot.

## Canon

[`canon/`](canon/README.md): `style/` holds the calibration winners (one per asset type:
portrait, item, location, enemy, status icon sheet) with their `.gen.json`; `audio/` will hold
the audio winners and one voice sample per speaker.

## Proposals for the engine layer

Decided in the engine layer on 2026-12-06; see "Proposals from the universe skins" in the
[engine README](../../README.md). Kept here as the record of what this skin asked for.

Found while writing this skin; decided here only as far as the universe may, left for the
engine (or the framework, via `process/propagation.md`):

1. **Hotspot control structure.** The clue hotspot (44 px target, a ring whose style changes
   with glimpsed / available / resolved, a glyph on a disc) is a control the engine renders;
   its structure and states belong in the engine's 05/07, with the universe providing only
   `color.semantic.clue.*` and the glyphs. This skin wrote its values in 05 pending that.
2. **Theme contract additions.** `tokens.yaml` here fills `controls`, `states` and
   `illustration_meets_ui` (button heights, danger look, bar height, focus ring, placeholder
   style, how portraits and location images are framed). The contract in the engine README
   does not list them; either add them to the contract or declare them engine-owned, so the
   two universes do not drift.
3. **Universe fonts.** The contract names `typography.display/body/mono`, but not how a
   universe's font files are bundled and loaded (per-universe `@fontsource` packages, a font
   list in tokens). The engine should decide the mechanism; this skin needs three OFL faces.
4. **Audio state keys.** The template's `audio.states` has menu, exploration, tension, combat,
   victory, defeat. This universe needs `sanity_loss`, `clue_resolved`, `exploration_night`,
   `safe_place` and `ending` as well, and an `audio.ambience` map per location type. Propose
   the engine (and the framework template) accept these as optional keys, and that content
   locations get an optional `ambience:` type field so the engine can pick the bed.
5. **Content note (not editable from this skin).** `content/universes/lovecraft/universe.yaml`
   → `narrator.voice` names another game's narrator as the reference; the bible's legal rule
   (no "in the style of" a protected work) suggests rewording it to the identity sentence in
   11 ("human, male, low register, dry and unhurried, literary without theatre…").
6. **Map background image.** The engine draws the node map; a drawn period chart as a
   background would be a new use of the `map` asset type and is a propagation candidate when
   the second universe wants one too.
7. **Icon glyph ownership.** The hotspot glyphs (`?`, `✓`) and the map node glyphs sit between
   the engine's UI family and the universe's families; this skin claims the hotspot glyphs as
   the `clue` family so they match the stamp look. The engine should confirm or take them.
