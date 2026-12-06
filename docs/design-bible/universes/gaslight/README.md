---
game: rpg-engine
universe: gaslight
framework_version: 0.3.0
status: calibrated        # draft | calibrated | stable
last_updated: 2026-12-07
---

# Design bible: Under the Gaslight (gaslight)

Investigative cosmic horror in London around 1888: a small, badly funded department of a
Royal university that looks into what the rest of the university refuses to name. Gas lamps,
fog, hansom cabs, the steam Underground, the telegraph and the plate camera as the
investigators' tools; cellars, crypts and lodges centuries older than anything in the New
World beneath them. Investigators with health and composure, odds shown as bands, clues that
can be glimpsed before they are found, skills that grow. The narrator is a human voice: the
department's reader of cases, dry, precise, faintly amused. (Working title; the author may
rename the universe.)

This is the **universe layer** of the rpg-engine bible (see [the engine README](../../README.md)
for the split). It is a complete skin: visual style, palette, icons, theme values, audio and
canon. Screen layout, behaviour, input and accessibility are the engine's and are not decided
here. Content: `content/universes/gaslight/` (stub).

**Mood: old · gaslit · veiled.** Style in one paragraph: a dark oil painting with layered
glazes in the manner of a nineteenth-century nocturne; warm umber shadows glowing over a
brown ground, gas-lamp halos in green-grey fog, wet cobbles throwing the light back, brass
rubbed bright by hands; one small matte ether-violet object reserved for the occult. Icons
are flat bone-white letterpress ornaments with engraved cuts. The period was chosen from
pictures on 2026-12-06 (five candidate periods, see [00](00-overview.md)); the style was
calibrated in two rounds on 2026-12-06/07 (eight winners in [canon/](canon/README.md)).

## Chapters

| # | Chapter | State |
| --- | --- | --- |
| 00 | [Overview](00-overview.md): vision, mood, lineage, references, anti-references, legal, period decision | decided (2026-12-06) |
| 01 | [Visual style](01-visual-style.md): written from the calibration winners | calibrated (2026-12-07) |
| 02 | [Colour](02-color.md): base, illustration and semantic values, contrast checked | decided (2026-12-07) |
| 03 | [Asset types](03-asset-types.md): composition and background overrides per type | decided (2026-12-07) |
| 04 | [Iconography](04-iconography.md): letterpress ornaments, families and subjects | calibrated (2026-12-07) |
| 05 | [UI visual](05-ui-visual.md): the theme (fonts, frames, controls) from the UI mock | decided (2026-12-07); first themed screenshot pending |
| 11 | [Audio](11-audio.md): identity, state map, ambience, UI sounds, voice | decided on paper (2026-12-07); calibration deferred |

Machine-readable half: [`tokens.yaml`](tokens.yaml) (fills the theme contract of the engine
README; built into `apps/game/public/themes/gaslight.json`), [`style-block.md`](style-block.md)
(calibrated 2026-12-07), [`audio-style-block.md`](audio-style-block.md) (draft).

## Topic states

Universe-owned topics from `framework/checklists/topics.md`. Engine topics are in the engine README.

| Topic | State |
| --- | --- |
| V01 Vision sentence and three mood words | decided, [00](00-overview.md) |
| V02 Genre lineage, references, anti-references | decided, [00](00-overview.md) (references described, no copies stored) |
| V04–V11 Visual style | calibrated, [01](01-visual-style.md) (the non-human creature not yet calibrated) |
| V12–V15 Colour | decided, [02](02-color.md) (one mode; light mode deferred with the engine) |
| V17 Composition overrides per type | decided, [03](03-asset-types.md) |
| V18, V19 Iconography | calibrated, [04](04-iconography.md) (one mixed sheet; per-family sheets with the content) |
| V20–V25 UI visual | decided, [05](05-ui-visual.md) |
| A01–A09, A13 Audio | decided on paper, [11](11-audio.md) |
| A14 Audio calibration | deferred (trigger: an audio tool is chosen or the framework gains an audio generator) |
| P02 Style block dated | calibrated 2026-12-07 |
| P04 Canon index | [canon/README.md](canon/README.md), eight entries |
| P09 Calibration round done | rounds 1–2 done (2026-12-06/07), 8 images at medium quality plus 15 exploration images |
| P11 Per-type style exceptions | decided: icons and transparent types inside the block |

## Canon

[canon/README.md](canon/README.md): street, reading room, two portraits, lantern, lodge member,
icon sheet, UI mock, each with its `.gen.json`. The exploration images were made with the
neutral exploration block; the record of each says so.

## Deferred

- The non-human enemy (what is under the city) and the river: no canon image; the first
  scenario that needs them generates them with the style block and `--ref canon/style/enemy.png`
  / `location.png`, and the winner joins the canon index.
- Per-family icon sheets (attribute, skill, status, clue): subjects are listed in 04; the mixed
  calibration sheet is the `--ref`.
- Audio calibration (A14) and the narrator's voice id.
- A light "daylight ledger" theme (02) when the engine supports a second mode.
- The first themed screenshots of the menu and the location screen for `canon/ui/`.

## Proposals for the engine layer

None yet. Needs found while writing this skin go here; the engine chapters, the other
universes and the framework are not edited from this universe.
