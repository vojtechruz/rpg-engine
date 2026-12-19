# Canon: Under the Gaslight

Canonical reference assets of the gaslight universe: the images and sounds every later asset
is checked against and generated from (`--ref`, or reference audio where the tool supports it).
Only approved assets live here, each with its `.gen.json`.

## Folders

- `references/` — external references from 00-overview (with source and what to take from each).
  Empty: the references are described in words in 00; a public-domain copy is added here only
  when it is actually passed as `--ref`.
- `style/` — the calibration winners: one or two per asset type, the definition of the
  universe's look.
- `objects/` — recurring objects (the lodge's violet disc, the department's gate, the
  investigator, the porter): one entry each, used as `--ref` whenever the object appears
  again. Empty until an object appears in a second image.
- `materials/` — crops showing how each material reads (optional until needed).
- `ui/` — the UI mock that defines the frame language of 05, and later the first themed
  screenshots of the menu and the location screen.
- `audio/` — the audio calibration winners and one voice sample per speaker in the cast table
  of 11. Empty: A14 deferred (see 11).

## Index

| ID | Type | File | Description | Use as ref for |
| --- | --- | --- | --- | --- |
| style-location | location | style/location.png | period exploration, chosen 2026-12-06: the street outside the department's Gothic Revival gate at dusk in fog, c. 1888; gas lamps on cast-iron posts with halos, wet cobbles, a hansom and an omnibus, a pillar box, telegraph wires, steam from the Underground stairs; 3:2 | every exterior location |
| style-location-interior | location | style/location-interior.png | calibration round 1 (2026-12-06): the department's reading room at night; one gas bracket with a frosted globe on the left, green baize table, open case-index drawer, folded plate camera, fog at a Gothic window, a blocked Norman arch in the undercroft behind the shelves; 3:2 | every interior location |
| style-portrait | portrait | style/portrait.png | period exploration, chosen 2026-12-06: the investigator, a woman in her early thirties, long narrow pale face, dark hair up with a curled fringe, grey eyes, a thin old scar through the left eyebrow, small dark felt hat with a net veil pushed up, black high-collared jacket with jet buttons, cameo at the throat; flat soot-brown background, lamp from the lower left | every portrait |
| style-portrait-porter | portrait | style/portrait-porter.png | calibration round 1 (2026-12-06): the porter, a former colonial sergeant in his late forties, broad weathered face, cropped grey hair, heavy moustache, broken nose, pale blue eyes, dark frock coat with brass buttons, white collar and black stock; same background and lamp | male and older portraits, NPC staff |
| style-item | item | style/item.png | calibration round 2 (2026-12-07, picked over the round-1 render): police bullseye lantern, black japanned tin worn to brass at the edges, convex lens with a small flame painted inside it, hinged shutter open, wire bail; visible brushstrokes, matte; oil study on transparent background | every item |
| style-enemy | enemy | style/enemy.png | calibration round 1 (2026-12-06): a lodge member in ceremonial dress, long black robe over evening dress, hood up, black net veil over the upper face, white kid gloves, silver-headed cane, polished shoes, one ether-violet enamel disc on a ribbon at the chest; full body, facing left (made before the facing-the-viewer rule of 2026-12-19; a style reference only, not a pose to copy), transparent background | every enemy and NPC full figure; the violet disc is the lodge's object |
| style-icon | icon_status | style/icons.png | calibration round 1 (2026-12-06, picked by the author over the plainer round-2 sheet): heart, candle with a gaslight-yellow flame, magnifying glass, bullseye lantern, key, eye; bone-white letterpress ornaments with engraved inner cuts, hard edges after alpha cleanup, 3 × 2 | every icon sheet of every family (attribute, skill, status, clue) |
| style-ui-mock | ui_mock | ui/ui-mock.png | calibration round 1 (2026-12-06): the location screen as the model imagined it from the engine zones: top bar with a brass clock ring, the reading room in a dark oak frame with brass corner plates and three brass hotspot rings, three portrait frames with oxblood and violet bars, a ledger narration panel, four engraved brass door-plate buttons; not shipped, the theme takes its grammar (05) | the first themed screenshot is compared against it |

Rejected in calibration (not stored): the round-1 lantern (glass and metal read as a render;
it is the reason for the "painted, not rendered" item sentence in `style-block.md`) and the
round-2 icon sheet (solid silhouettes with empty holes, no inner cuts; the author preferred the
engraved round-1 sheet, so the icon rule was relaxed in 04). The period exploration's other
twelve images (four other periods) and the contact sheets stayed in the scratchpad.

Rules: an object gets an ID the first time it appears in a second image; a speaker gets one the
first time it has a second line. The description lists the details that must stay the same
(colour, shape, damage, insignia; for voices register, pace, accent, voice id). A canon asset
is replaced only by a conscious decision noted in the style block's changelog; old versions
live in git.
