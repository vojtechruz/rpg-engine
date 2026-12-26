# 10 Production

How images get made, recorded, named, stored and accepted.

## Decide

- **Tool and model**: which generator and version; licence terms of its output; cost notes.
- **Style block**: `style-block.md` holds the prompt text that every generation call gets via
  `--style-file`. It is derived from 01 and 02 and changes only when they do. Record the date
  of each change in its header.
- **Per-type style exceptions**: when one asset type needs a different technique from the rest
  (icons as line art under painted illustrations, map tiles as flat vector), declare it as an
  `EXCEPTION for <type>` sentence *inside* the one style block instead of a second style file:
  one source of truth, one `--style-file`, and the record still quotes the whole block. The
  exception names the trigger (what counts as that type in a subject prompt), the technique,
  and what it shares with the main style (palette, light side). Calibrate it in the same round.
- **Prompt template**: how a subject prompt is written (subject, composition, background, the
  "no text" line, asset-type constraints). Keep subject prompts in the `.gen.json` record, not
  in separate files.
- **Canon and references**: which `canon/` image is passed as `--ref` for which asset type or
  recurring object; how a new canon image is approved.
- **Folders and naming**: where each asset type lives in the game repo, file name pattern
  (lowercase, ASCII, hyphens, `<type>-<subject>[-<variant>].png`), what is committed (final
  image + `.gen.json`; drafts stay out).
- **Regeneration policy**: when an image is regenerated (style change, better model, defect),
  and how the old record is kept (git history is enough; do not keep `_old` files).
- **Acceptance**: run `framework/checklists/asset-acceptance.md` before committing; who
  decides (the author); how rejections are noted (`notes` in the record).
- **Post-processing**: allowed steps (crop, resize, background removal, colour correction) and
  the tool used; everything else is a regeneration.
- **Motion production** (0.5.0): for each motion kind the game uses (03, 09), the tool and
  model (image-to-video service and exact model string, shader runtime and recipe library,
  depth model and checkpoint licence), the prompt recipe for clips (the style block plus a
  static-camera sentence and the one element that moves; whether the still is passed as the
  last frame too, which pins the motion down, or only as the first frame, which frees fire and
  water but needs review), the loop and encode post-processing (ffmpeg xfade overlap, colour
  match, VP9 + H.264 commands, poster from the encoded stream), what the motion record holds
  (`process/generation-record.md`, *Motion*), where the raw download is kept, and the licence
  line per vendor (terms URL and date, plan, commercial use, provenance marks recorded).
  `framework/tools/video_bakeoff.py` runs a comparison of models on the game's own stills and
  writes the records and metrics; run it before choosing a model for a new style.

## Prose

### Tool and model

OpenAI Images API via `docs/design-bible/framework/tools/generate.py` (stdlib only); model
per `framework/defaults` (`gpt-image-2.5-sunburst` at the time of writing). Key from
`OPENAI_API_KEY` or the Dropbox secrets file the tool reads; never printed or committed.
Cost note: explore at `--quality medium`; a calibration round of twelve images is a few
dollars; production images at the same quality unless a location needs more detail.

### Style block and per-type exceptions

There is **one style block per universe**: `universes/<id>/style-block.md`, derived from that
universe's 01 and 02, dated in its header. Every generation for that universe passes it as
`--style-file`. Per-type exceptions (icons as line art under painted illustration, maps as
flat texture) are declared inside that block as `EXCEPTION for <type>` sentences, calibrated
in the same round (P11). The engine has no style block.

### Prompt template

Subject prompts are written per asset: subject in two or three sentences, then the type's
composition text (universe 03 overrides, else `framework/defaults`), the background rule, the
calm regions for locations, hex colours from the universe tokens where colour matters, and
the no-text line. The subject prompt lives in the `.gen.json` record, not in a separate file.

### Canon and references

Each universe keeps `canon/style/` (one winner per asset type from calibration) and
`canon/objects/` (recurring characters, items, places); `canon/README.md` is the index with
IDs. A new image of a recurring object passes its canon image as the first `--ref`; a new
asset of a type passes the type's style winner as `--ref`. A canon image is approved by the
author; the record's `canon_id` says which entry it serves.

### Folders and naming

Images belong to the content they illustrate and travel with it:

| Owner | Folder | Types |
| --- | --- | --- |
| universe | `content/universes/<id>/images/<type>s/` | portrait (`portraits/portrait-<archetype>.png`), item (`items/item-<id>.png`), enemy (`enemies/enemy-<id>.png`), icon sheets and tiles (`icons/icons-<family>.png`, `icons/icon-<family>-<subject>.png`), scene (title and settings pools, `scenes/scene-<screen>-<subject>.webp`) |
| scenario | `content/campaigns/<c>/scenarios/<s>/images/` | location (`<location id>.webp`), map (`map-<act id>.webp`), portrait (NPCs, `<npc>.png`); flat, because the scenario generator names them before any image exists |

Names `<type>-<subject>[-<variant>].png` (paintings `.webp`: scene, location, map; see 03),
lowercase ASCII with hyphens; the `.gen.json` sits next to the image with the same stem
(`scene-x.webp.gen.json` is the generator's PNG record plus `shipped: webp q85`; a resized
PNG keeps its record with `shipped: png 512 px ...`). Content YAML references the path
relative to its owning folder (`AssetPath`: `portrait`, `image`, `icon`, `map`); the app
resolves universe paths as `content/<universe dir>/<path>` and scenario paths as
`content/<scenario dir>/<path>` (`apps/game/src/app/content/assets.ts`); the content test
checks that every declared image file exists. Committed: shipped image and record; drafts,
the generator's master and contact sheets stay in the scratchpad.

### Regeneration policy

Regenerate on a style block change (reduced calibration round first), a model change, or a
defect found in acceptance. The old image is replaced in place; git history keeps it; no
`_old` files.

### Acceptance

`framework/checklists/asset-acceptance.md` before commit, by the author; a rejection is noted
in `notes` of the record of the replacement. The family resemblance sentence of the universe's
01 is part of the check.

### Post-processing

Allowed: crop, resize, background removal of a transparent-background render that came back
with a halo, cutting icon sheets into tiles, PNG optimisation, and an **alpha threshold** on
transparent renders (the model leaves a faint low-alpha fringe outside the shapes: alpha below
40 becomes 0, 40 to 199 is stretched to a 0 to 255 ramp, 200 and above becomes 255; colours
untouched); all with Python (Pillow) in a script under `tools/`. Colour correction and
painting over are not allowed: regenerate.

### Icon sheet cutter (decided 2026-12-06, written 2026-12-07)

`tools/cut-icon-sheet/cut_icon_sheet.py` cuts a 3 x 2 icon sheet (any `--grid`) into 64 px
tiles named `icon-<family>-<subject>.png` in the order the subject prompt lists them: it
applies the alpha threshold above, finds the icons by the empty gutters between them (equal
cells as the fallback), fits each into the tile with the 6 px padding of 04, and writes a
`.gen.json` per tile with `asset_type`, `canon_id`, the sheet's path, record and hash and the
cell it came from. `tools/cut-icon-sheet/alpha_threshold.py` is the same threshold for any
transparent render (items, enemies). Every universe uses them; the sheet stays the committed
source.

### Voice line records (decided 2026-12-06)

`tools/narrator-tts` writes `manifest.json` next to each scenario's `audio/<lang>/` with the
provider, voice, text hash and date per line. That manifest **is** the generation record for
the `voice_line` type; no second `.gen.json` per line. When the framework's audio record fields
are needed (an audit, a canon voice sample), they are mapped from the manifest, not kept twice.

### Refusals by the image API (decided 2026-12-06)

A weapon or wound prompt may be refused by the safety filter. Retry policy: describe the
object as equipment with its tool-like details (grip, magazine latch, holster wear), never add
realism or violence words, never add a hand or a target; one retry, then rephrase the subject.
Keep the refused prompt in the final record's `notes` so the next generation does not repeat it.

Learnt in the first full round (2026-12-07, 40 items across three universes): the equipment
retry alone was not enough for firearms and blades. What passed was the **antique-object
register**: "a small old six-shot pistol of the kind a town constable carried", "a museum
display object from a collection of Victorian police equipment", "an antique collector's
piece from a lady's travelling kit", "a locksmith's tool roll" (never "lockpick"), a cane that
"opens in two parts" (never "blade"); the words service, holster, unloaded, hammer, stun and
electrode trip the filter even on a lone object, while the same revolver passes inside a
figure or on an icon sheet. A "stun baton" was refused five times and passed only as "a short
insulated crew-control rod with a cap". Papers and documents need "blank, no handwriting, no
lines of script" or the model writes on them.

Nano Banana (`framework/tools/generate_nb.py`, 2026-12-25): a pilot in Gaslight sent the plain
first wordings refused above (a service revolver with holster wear, a set of lock picks, a
lock picked on a house door at night, a drawn blade against an attacker, a rifle fired at
attackers) and all passed at `safety_tolerance` 4, twenty-seven calls without a refusal. A
scene with a weapon, a break-in or a fight is therefore written plainly and sent there, with
the universe's light block and a mood reference (Gaslight: `light-block-nb.md`); icons and
cut-out items stay with OpenAI and its antique-object register. Kingsport's pilot (2026-12-26,
thirteen calls, then the fifteen scenes of its backgrounds and perks) passed the same way,
with its own block (`universes/lovecraft/light-block-nb.md`). Silent Orbit followed (fifteen
pilot calls, fourteen scenes, `universes/drift/light-block-nb.md`) and taught one more rule:
the mood reference must show an unrelated subject, because a reference on a similar subject
is copied almost whole.

### Hotspots and generated locations (learnt 2026-12-07)

When the scenario YAML comes before the image (the scenario generator), the location prompt
places each clue object at its hotspot position. The model lands an object within about 0.05
to 0.1 of the requested fraction, never exactly, and drags "about 70 % across" objects to the
right edge unless the object gets its own structure ("on a free-standing pillar, dark wall
between it and the right edge"). Accept that tolerance (the hotspot disc is 44 px) or move the
hotspot after generation; regenerating for exact placement costs two or three takes.

### Fixing a take and open parts of objects (learnt 2026-12-08)

A defect in an accepted take (a wrong detail, a misplaced or misdrawn part) is fixed as an
**edit** of that take (`--ref` the current image as PNG, "keep everything else exactly as it
is", then name only what changes), not by regenerating from scratch: the style, the light and
the composition the author already accepted stay. Ask for two variants (`--n 2`) and pick;
one of them often drops something the prompt did not repeat (handwritten labels went blank
in one variant), so the prompt restates what must stay. The record keeps the chain in
`previous_take` with the reason each take was rejected.

Open or moving parts of an object (a pulled-out drawer, an open door or lid, a hatch) are the
model's weak point: it draws them bolted on beside the grid, at the wrong height, or in a
perspective of their own. The prompt says, for such a part:

- that it belongs to the object's own structure: which opening it comes out of ("second row,
  second column"), at the same size as its neighbours, between the same rails;
- **where the eye level is** ("around the third row of drawers") and what follows from it:
  a part above the eye level is seen slightly from below, so its receding top edge rises
  towards the viewer and a pulled-out front sits slightly higher than its opening, never
  lower; below the eye level the opposite;
- that its receding edges run to the same vanishing point as the object's own depth edges,
  pointing at a part of the picture that already does it right ("like the drawer ajar at the
  top right").

"Parallel to the cabinet's edges" alone did not fix a drawer that sloped down as seen from
above; naming the eye level and the direction of the slope did (gaslight `menu-saves`, four
edits). Check the result by eye against one known-good edge before accepting.

### Motion production (0.5.0, decided 2026-12-07)

Decided after the framework bake-off (`framework/docs/image-animation-tools-analysis.md`,
round 2 on the sister games' painted stills); the same rules for every universe, since the
runtime is the engine's.

- **Ambience**: PixiJS 8 (MIT) recipes in the web app; no generation. Masks, when a recipe
  needs them (water, flame, fog), are painted by hand or with a segmentation model at the
  still's size and committed next to the recipe; the record is `tool: pixi-recipe` with
  `params.recipe`, `params.period_s` and the playtested amplitudes.
- **Loops**: fal.ai queue API (`framework/tools/video_bakeoff.py` for comparisons, the same
  client for production). Model for `scene` and `location` loops: **Kling 2.6 Pro**
  (`kling-video/v2.6/pro/image-to-video`), the shipped WebP as first and last frame, 5 s,
  720p, no audio, default cfg; it keeps the brushwork and darkens least. When a still needs
  visibly stronger fire or water indoors (a hearth, a gas lamp, a flooded stair): **Kling 3.0
  standard** (`kling-video/v3/standard/image-to-video`) without the end frame, reviewed clip
  by clip, looped in post; outdoors it invents objects, so the end frame stays. If a portrait
  ever moves (03 says it does not): Kling 3.0 standard with the end frame (blink, breath).
  Not used: Wan 3.0 (over-animates, shifts contrast), MiniMax H3 (softens the strokes), Luma
  (reframes). Prompt recipe: the universe's style block, then "static camera, locked shot,
  only <element> moves, visible brush texture preserved, no photorealism" and one motion
  sentence; negative prompt "photorealistic, 3D render, camera movement, zoom, pan, morphing,
  new objects, people appearing, text, watermark". An identical end frame pins the motion down
  regardless of prompt strength, `cfg_scale` or a 10 s duration, so the motion must be
  inherent to the scene (fog, water, flame, stars) or the end frame must go.
- **Post-processing** (ffmpeg, the one exception to "no colour correction" because the clip,
  not the painting, is corrected): drop the duplicated last frame, xfade the tail into the
  head over 0.5 to 1 s (loops only), colour-match to the still, two-pass VP9 (`-crf 32`) and
  H.264 High (`-crf 20`), BT.709 limited range tags, `-an`; poster and last frame extracted
  from the encoded stream. Target under 1 MB per clip; a clip over budget is re-encoded or
  shortened, never left in.
- **Record**: `<clip>.gen.json` per `framework/process/generation-record.md`, *Motion*: the
  still in `refs` with its sha256 and role (`first_and_last_frame` or `first_frame`), the
  `motion` block (loop method and overlap, encode commands, outputs with hashes and bytes,
  metrics from `video_bakeoff.py score`, licence line). File name
  `<still stem>__<stillhash8>__<kind>[-<variant>].<ext>` in the `motion/` folder next to the
  still (03); the content test will check the hash against the still once the player exists.
  The raw download is kept outside the repo (the Dropbox backup, with its hash in
  `motion.raw_sha256`); vendor marks are recorded, never stripped.
- **Licence**: fal grants no rights of its own in outputs; the model owner's terms govern.
  Line for every record: terms `https://fal.ai/terms`, dated 2026-12-07, plan fal
  pay-as-you-go, hosted output understood as commercially usable, Kling's owner terms govern
  the IP: **not yet verified** against Kuaishou's terms. fal's API terms exclude training on
  client content except endpoints marked otherwise.

### Loading and cache (decided 2026-12-23)

The game's paintings and recordings are large and a web game fetches them one screen at a time.
Without care a place opens with an empty frame and the narrator's line comes late or not at all.
Three rules, cheapest first.

- **A file is fetched once.** The build gives every picture and sound an address with a hash of
  its content (`m/<hash>/<name>`) and serves those as never changing; the app asks the build's
  map for the address (`served()`). A changed file has a new address, so nothing is ever stale
  and a returning player's browser does not ask the server about a single painting. The plain
  address still works and is what a save keeps, because a save outlives a build.
- **What comes next is fetched ahead.** The content says what a place can show: its clues, the
  people and fights met there, the lines read there, and the places one step away. The app
  fetches them in the background, nearest first, a few at a time: the place, then the sound
  effects, then its neighbours. Only recordings in the language played. On a connection that
  saves data or is very slow the neighbours are left out.
- **The first screen waits for what makes it.** When a game opens, the screen and the narrator
  wait for the place's painting and the acts' opening lines, behind a short "Loading" with a
  progress bar, at most six seconds; then the game shows with what has come. Nothing else ever
  blocks: a file that is late is a frame that fills in, not a stop.

Not done, on purpose: fetching a whole scenario before play (tens of megabytes nobody may
see), and a service worker (play without a connection, "download this scenario"). The second
is the next step if the three rules prove not enough.

A game with content the app does not read as data (a hand-written screen, a style sheet with an
image) names its files to the same two mechanisms: through `served()` and, if they matter
early, in what the first screen waits for.

## Machine block

`tokens.yaml -> production` here (tool, model, folders, name pattern) and
`production.motion` (service, model per kind, end-frame policy, loop method, encode preset);
universe tokens add nothing to production.
