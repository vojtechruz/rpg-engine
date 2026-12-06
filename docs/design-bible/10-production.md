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
| universe | `content/universes/<id>/images/<type>s/` | portrait (archetypes), item, enemy, icon sheets, scene (title and settings pools, `scene-<screen>-<subject>.webp`) |
| scenario | `content/campaigns/<c>/scenarios/<s>/images/<type>s/` | location, map, portrait (NPCs) |

Names `<type>-<subject>[-<variant>].png` (scenes `.webp`, see 03), lowercase ASCII with
hyphens; the `.gen.json` sits next to the image with the same stem (`scene-x.webp.gen.json`
is the generator's PNG record plus `shipped: webp q85`). Content YAML references the path
relative to its owning folder (`AssetPath`); the loader resolves scenario paths and the app
resolves universe scene paths (`content/<universe dir>/<image>`); the content test checks
that every declared scene file exists. Committed: final image and record; drafts, the full
PNG of a scene and contact sheets stay in the scratchpad.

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

### Icon sheet cutter (decided 2026-12-06, script not written yet)

One script in `tools/` cuts a 3 x 2 icon sheet into 64 px tiles named
`icon-<family>-<subject>.png` in the order the subject prompt lists them, applies the alpha
threshold above, and copies `asset_type`, `canon_id` and the sheet's record path into each
tile's `.gen.json`. Both universes use it; the sheet stays the committed source.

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

## Machine block

`tokens.yaml -> production` here (tool, model, folders, name pattern); universe tokens add
nothing to production.
