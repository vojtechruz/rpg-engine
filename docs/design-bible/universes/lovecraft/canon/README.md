# Canon: Shadows over Kingsport

Canonical reference assets of the lovecraft universe: the images and sounds every later asset
is checked against and generated from (`--ref`, or reference audio where the tool supports it).
Only approved assets live here, each with its `.gen.json`.

## Folders

- `references/` — external references from 00-overview (with source and what to take from each).
  Empty: the references are described in words in 00; a public-domain copy is added here only
  when it is actually passed as `--ref`.
- `style/` — the calibration winners: one per asset type, the definition of the universe's look.
- `objects/` — recurring objects (the Order's sign, the medallion, the professor's letters,
  Professor Wright, the hound): one entry each, used as `--ref` whenever the object appears
  again. Empty until an object appears in a second image.
- `materials/` — crops showing how each material reads (optional until needed).
- `ui/` — screenshots or mocks that define the UI look. Empty: the theme is CSS from
  `tokens.yaml` (05); the first themed screenshot of the location screen goes here.
- `audio/` — the audio calibration winners and one voice sample per speaker in the cast table
  of 11. Empty: A14 deferred (see 11).

## Index

| ID | Type | File | Description | Use as ref for |
| --- | --- | --- | --- | --- |
| style-portrait | portrait | style/portrait.png | calibration winner, round 1 (2026-12-06): Harriet Cole, investigator, early thirties, felt cloche hat, charcoal wool coat with the collar up, knitted scarf, notebook in the breast pocket; flat slate background `color.base.surface`, tinted charcoal | every portrait |
| style-item | item | style/item.png | calibration winner, round 2 (2026-12-06): kerosene hand lantern, tarnished brass, sooted globe, small dim flame contained in the glass, salt crust on the base; charcoal study on transparent background | every item |
| style-location | location | style/location.png | calibration winner, round 1 (2026-12-06): Professor Wright's house on the hill in sea fog, shutters closed by day, iron fence, town roofs and harbour below, a tide line of damp on the clapboard; 3:2 | every location |
| style-enemy | enemy | style/enemy.png | the calibration winner of round 2 (2026-12-06) redrawn turned towards the viewer (2026-12-19): the Hound of the Order, coming at us with the head lowered and pointed at the viewer, gaunt, eyeless long skull, mouth closed, one joint too many in the hind legs, tide-green ridge along the spine; charcoal silhouette on transparent background | every enemy and creature |
| style-icon-status | icon_status | style/icons-status.png | calibration winner, round 3 (2026-12-06, after author feedback): condition sheet (shaken, wounded, old wound, nightmares, aiming, overloaded), one closed old-paper stamp silhouette per icon with at most two cuts, no accent, hard edges after alpha cleanup, 3 × 2 | every icon sheet of every family (attribute, skill, status, clue) |

Rejected in calibration (not stored): round-1 lantern and hound, both glossy 3D renders that
failed the family resemblance test; they are the reason for the transparent-types sentence in
`style-block.md`. The round-1 icon sheet (secondary elements beside the motifs, a soft halo)
was replaced by the round-3 winner at the author's request. The contact sheets stayed in the
scratchpad.

Rules: an object gets an ID the first time it appears in a second image; a speaker gets one the
first time it has a second line. The description lists the details that must stay the same
(colour, shape, damage, insignia; for voices register, pace, accent, voice id). A canon asset
is replaced only by a conscious decision noted in the style block's changelog; old versions
live in git.
