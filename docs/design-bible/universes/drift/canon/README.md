# Canon (drift)

Canonical reference assets of the *Silent Orbit* skin: the images and sounds every later asset
is checked against and generated from (`--ref`, or reference audio where the tool supports
it). Only approved assets live here, each with its `.gen.json`.

## Folders

- `references/` — external references from 00-overview (with source and what to take from each).
- `style/` — the calibration winners: one per asset type, the definition of the universe's look.
- `objects/` — recurring objects (the station, the crew's ship, iconic items, the drones): one
  entry each, used as `--ref` whenever the object appears again.
- `materials/` — crops showing how each material reads (optional until needed).
- `ui/` — screenshots or mocks that define the UI look and the screen skeleton.
- `audio/` — the audio calibration winners (one music cue, one ambience, one SFX family
  sample, one UI sound set) and one voice sample per speaker in the cast table of 11.

## Index

| ID | Type | File | Description | Use as ref for |
| --- | --- | --- | --- | --- |
| style-portrait | portrait | style/portrait.png | calibration winner, round 1 (2026-12-06): Ines Kowal, station engineer, mid forties, grey-streaked cropped hair, burn scar on the left jaw, white-and-grey vac-suit with helmet off, grey neck ring, ice-cyan status strip on the chest plate; flat hull-panel background, cool key from upper left, amber rim on the right | every portrait |
| style-item | item | style/item.png | calibration winner, round 1: pulse pistol, boxy dark polymer and dull alloy, eight-light charge strip, lanyard ring, transparent background | every item |
| style-location | location | style/location.png | calibration winner, round 1: the airlock of Kessler-4, 3:2: suit lockers on the left with the third hook empty, outer hatch in the middle, inner pressure door with a red panel light on the right, dried coolant trail on the grating, frost | every location |
| style-enemy | enemy | style/enemy.png | calibration winner, round 1: maintenance drone, pale scuffed alloy box with orange hazard stripes, four cold-gas nozzles, one camera lens, extended welding arm with a lit orange tip, trailing service cable, facing left (made before the facing-the-viewer rule of 2026-12-19; a style reference only, not a pose to copy), transparent background | every enemy and every drone |
| style-icon-status | icon_status | style/icons-status.png | calibration winner, round 1b (icon sheet redone after the author's review): filled placard status sheet (dazed, suit breach, scar, overclocked, overloaded, low air), 3 x 2, solid frost-white silhouettes with one cut-out and at most one cyan or orange accent, hard edges, no glow | every icon sheet of every family |
| style-ui-location | ui_mock | style/ui-mock-location.png | calibration winner, round 1: location screen following the engine zones (status bar with clock and air bar, main image with hotspot rings, side column with description, exits and tagged log); look reference only, never shipped | UI mocks; the theme build reads it for surfaces, borders and the active ring |

Not yet in canon: `references/` (00-overview describes the references in words; no copies are
stored), `objects/` (first entry when an object appears in a second image; the drone above
will become `obj-maintenance-drone` the first time it is drawn again), `materials/`, `ui/` (the
mock above stands in until real screenshots exist), `audio/` (deferred with A14 in chapter 11;
the narrator's canon sample is added when the author pins the ElevenLabs voice id).

Rules: an object gets an ID the first time it appears in a second image; a speaker gets one
the first time it has a second line. The description lists the details that must stay the
same (colour, shape, damage, insignia; for voices register, pace, accent, voice ID). A canon
asset is replaced only by a conscious decision noted in the style block's change table; old
versions live in git.
