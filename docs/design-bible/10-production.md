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

<!-- Decisions, folder table, naming examples. -->

## Machine block

`tokens.yaml` → `production` (tool, model, folders per asset type, name pattern).
Generation record schema: `framework/process/generation-record.md`.
