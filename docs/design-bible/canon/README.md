# Canon (engine)

The engine layer has no canon images or sounds. Each universe keeps its own canon under
`../universes/<id>/canon/` with the index described by the framework template below.

---

# Canon

Canonical reference assets: the images and sounds every later asset is checked against and
generated from (`--ref`, or reference audio where the tool supports it). Only approved
assets live here, each with its `.gen.json`.

## Folders

- `references/` — external references from 00-overview (with source and what to take from each).
- `style/` — the calibration winners: one per asset type, the definition of the game's look.
- `objects/` — recurring objects (the ship, the party, iconic items, the main villain): one
  entry each, used as `--ref` whenever the object appears again.
- `materials/` — crops showing how each material reads (optional until needed).
- `ui/` — screenshots or mocks that define the UI look and the screen skeleton.
- `audio/` — the audio calibration winners (one music cue, one ambience, one SFX family
  sample, one UI sound set) and one voice sample per speaker in the cast table of 11.

## Index

| ID | Type | File | Description | Use as ref for |
| --- | --- | --- | --- | --- |
| style-portrait | portrait | style/portrait.png | calibration winner, round N | every portrait |
| obj-<name> | item | objects/<name>.png | <what it is, distinguishing details> | any image showing it |
| style-music | music_track | audio/music-exploration.ogg | audio calibration winner, round N | every music cue |
| voice-<speaker> | voice_line | audio/voice-<speaker>.ogg | <identity words, voice ID or settings> | every line of that speaker |

Rules: an object gets an ID the first time it appears in a second image; a speaker gets one
the first time it has a second line. The description lists the details that must stay the
same (colour, shape, damage, insignia; for voices register, pace, accent, voice ID). A canon
asset is replaced only by a conscious decision noted in the bible's changelog; old versions
live in git.
