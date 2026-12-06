---
game: rpg-engine
universe: gaslight
framework_version: 0.3.0
status: draft            # draft | calibrated | stable
last_updated: 2026-12-06
---

# Design bible: Under the Gaslight (gaslight)

Investigative cosmic horror in London around 1888: a small, badly funded department of a
Royal university that looks into what the rest of the university refuses to name. Gas lamps,
fog, hansom cabs, the steam Underground, the telegraph and the plate camera as the
investigators' tools; cellars, crypts and lodges centuries older than anything in the New
World beneath them. Investigators with health and composure, odds shown as bands, clues that
can be glimpsed before they are found, skills that grow. The narrator is a human voice: the
department's reader of cases, dry, precise, faintly amused. (Working title; the author may
rename the universe before the content stub is written.)

This is the **universe layer** of the rpg-engine bible (see [the engine README](../../README.md)
for the split). It is a complete skin: visual style, palette, icons, theme values, audio and
canon. Screen layout, behaviour, input and accessibility are the engine's and are not decided
here. Content: `content/universes/gaslight/` (stub to be written).

**Mood: old · gaslit · veiled.** Style hypothesis in one paragraph: a dark oil painting with
layered glazes in the manner of a nineteenth-century nocturne; warm umber shadows over a
brown ground, gas-lamp halos in green-grey fog, wet cobbles throwing the light back, brass
rubbed bright by hands; one small ether-violet accent reserved for the occult. Icons are flat
letterpress printer's ornaments, one closed bone-white silhouette each. The period was chosen
from pictures on 2026-12-06 (five candidate periods, see [00](00-overview.md)); the style is
a draft until calibration round 1.

## Chapters

| # | Chapter | State |
| --- | --- | --- |
| 00 | [Overview](00-overview.md): vision, mood, lineage, references, anti-references, legal, period decision | decided (2026-12-06) |
| 01 | Visual style | draft: hypothesis in [style-block.md](style-block.md); written from the calibration winners |
| 02 | Colour | draft: palette hypothesis in the style block; semantic values with 01 |
| 03 | Asset types: composition and background overrides per type | draft: phrasings in the style block |
| 04 | Iconography | draft: letterpress ornaments, to be calibrated |
| 05 | UI visual: theme | not started |
| 11 | Audio | not started (decided on paper later; calibration deferred) |

Machine-readable half: `tokens.yaml` (not written yet; will follow the theme contract in the
engine README), [`style-block.md`](style-block.md) (dated draft), `audio-style-block.md`
(not written yet).

## Topic states

Universe-owned topics from `framework/checklists/topics.md`. Engine topics are in the engine README.

| Topic | State |
| --- | --- |
| V01 Vision sentence and three mood words | decided, [00](00-overview.md) |
| V02 Genre lineage, references, anti-references | decided, [00](00-overview.md) (references described, no copies stored) |
| V04–V11 Visual style | draft, calibration round 1 pending |
| V12–V15 Colour | draft |
| V17 Composition overrides per type | draft, [style-block.md](style-block.md) |
| V18, V19 Iconography | draft |
| V20–V25 UI visual | not started |
| A01–A09, A13, A14 Audio | not started |
| P02 Style block dated | draft dated 2026-12-06 |
| P04 Canon index | not started (`canon/` empty) |
| P09 Calibration round done | pending |
| P11 Per-type style exceptions | draft: icons and transparent types inside the block |

## Canon

`canon/` does not exist yet. Candidates from the period exploration (scratchpad): the street
outside the department's gate c. 1888 and the investigator's portrait c. 1888, both made with
the neutral exploration block; they are promoted only if they survive calibration round 1
next to the item, enemy and icon sheet.

## Proposals for the engine layer

None yet. Needs found while writing this skin go here; the engine chapters, the other
universes and the framework are not edited from this universe.
