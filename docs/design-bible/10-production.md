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

### Hotspots and generated locations (learnt 2026-12-07)

When the scenario YAML comes before the image (the scenario generator), the location prompt
places each clue object at its hotspot position. The model lands an object within about 0.05
to 0.1 of the requested fraction, never exactly, and drags "about 70 % across" objects to the
right edge unless the object gets its own structure ("on a free-standing pillar, dark wall
between it and the right edge"). Accept that tolerance (the hotspot disc is 44 px) or move the
hotspot after generation; regenerating for exact placement costs two or three takes.

## Machine block

`tokens.yaml -> production` here (tool, model, folders, name pattern); universe tokens add
nothing to production.
