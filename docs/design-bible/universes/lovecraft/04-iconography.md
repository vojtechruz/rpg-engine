# 04 Iconography

Icons (skills, stats, statuses, actions, map markers) follow different rules from illustrations:
they must read at 16–32 px, in a row of twenty, and in two states (normal, disabled). AI
generation is weakest here, so the rules are strict.

## Decide

- **Families**: which icon families exist (stat, status/effect, skill/action, item category,
  map marker, UI control) and whether they share one visual language or differ on purpose.
- **Grid and sizes**: design size (e.g. 64 px), display sizes, padding inside the box.
- **Construction**: silhouette-first, stroke width or filled shapes, perspective (flat frontal
  vs 3/4), outline yes/no, maximum number of colours per icon. If icons use a different
  technique from 01, it is declared as an exception in the style block (see 10).
- **Backgrounds**: none, flat disc, framed tile; how rarity or state changes the frame.
- **Colour**: do icons use semantic colours (02) or stay monochrome with colour on the frame?
- **States**: normal, hover, active, disabled, locked, cooldown. What changes.
- **Source of truth**: generated as a sheet and cut, or one per icon? SVG or PNG?

## Prose

The UI control family (close, settings, save, back, the map node glyphs) is the engine's
(`../../04-iconography.md`). This universe owns the **attribute, skill, status and clue**
families. They are the one place the bible leaves the charcoal of 01: icons are **flat
rubber-stamp marks**: one motif per icon, one closed solid old-paper silhouette with at most
two cuts inside it, no secondary elements, no texture detail, a subtle stamped edge, hard
edges on a fully transparent background (no glow, bloom, halo or vignette), no wash, no
gradient, no shading, at most two colours (old paper for the mark, at most one small
lamp-brass accent, usually none). Reason: a smudged charcoal icon has no silhouette at
16 px; a single stamped shape does, and a stamp is what a 1920s archive puts on paper.
Declared as the `EXCEPTION for icons` sentence in `style-block.md`. Calibrated with the
status sheet: the round-1 sheet was rejected by the author as too busy and too painted
(secondary elements beside the motifs, a soft halo), and round 3 (icon sheet only, three
variants) produced the canon sheet.

- **Families and subjects**
  - `attribute` (six, `attributes.yaml`), one silhouette each: strength (a clenched fist),
    agility (a hand with spread fingers), intellect (a closed book), will (a candle flame),
    perception (an open eye, one cut for the pupil), charisma (a single profile with the
    mouth open as one cut).
  - `skill` (twelve, `skills.yaml`, grouped as in `skill-groups.yaml`), one silhouette each:
    spot (a magnifying lens), occultism (a ring with one gap, never a legible sigil), library
    use (a card drawer), lockpicking (a key alone), persuasion (an open hand palm up),
    intimidation (a raised fist), firearms (the revolver from the status sheet), melee (a
    knife), dodge (a leaning figure), stealth (a shoe print), medicine (a rolled bandage),
    athletics (a running figure).
  - `status` (`conditions.yaml` plus overload): the calibrated sheet: shaken (a head in
    profile with one zigzag cut), wounded (a forearm with two bandage cuts), old wound (a
    heart with one crack), nightmares (a closed eye, one lid cut), aiming (a revolver),
    overloaded (a bent figure under a sack as one shape). New conditions join the family
    with the same rules: one shape, at most two cuts.
  - `background` (six, `backgrounds.yaml`), added 2026-12-26, one silhouette each:
    detective-agency (a fedora), war-veteran (a medal on its ribbon), seance-circle (a round
    pedestal table), miskatonic (a mortarboard with its tassel), rum-runner (a wooden dory loaded with two crates;
    the first sheet's motor launch read as too modern and was replaced from
    `icons-background-2.png`), country-doctor (a doctor's bag). Sheet `icons-background.png`. There is no `perk` family
    (engine 03).
  - `clue` (three): the hotspot glyphs for glimpsed (no glyph, the dashed ring alone),
    available (a question mark drawn as a stamped shape, the one exception to "no letters"
    because it is punctuation inside the UI, not in an image), resolved (a check mark). The
    ring itself is CSS (05).
- **Grid and sizes**: designed at 64 px in a 1024 px sheet (3 × 2 cells of 341 px, cut and
  downsized with Pillow; the clue family is 3 × 1), 6 px padding, displayed at 16, 24 and
  32 px.
- **Construction**: silhouette first; one closed filled shape per icon, no stroke, no
  outline, no second element beside it; at most two cuts inside the shape and no detail that
  disappears at 16 px; frontal or strict profile, no perspective, no ground shadow; the
  subtle stamped edge is the only texture; hard edges, no glow or halo; at most two colours
  and the brass accent is optional (the canon sheet uses none).
- **Post-processing**: the model paints a faint semi-transparent haze around transparent
  subjects; icon sheets get an alpha cleanup with Pillow (alpha below 40 to 0, the rest
  rescaled) before cutting, recorded in `post_processing` of the `.gen.json`.
- **Backgrounds**: none on the sheet. The UI places status icons on a `surface_raised` disc
  in the corner of a portrait and on the party card; attribute and skill icons sit bare in
  front of their label on the character sheet; clue glyphs sit inside their ring over the
  location image.
- **Colour**: the mark is always old paper; the semantic colour of 02 lives on the disc, the
  ring or the badge, never inside the mark, so one icon serves every state. A trauma
  condition (old wound, nightmares) gets a `semantic.negative` hairline on its disc; aiming
  gets a `semantic.positive` one.
- **States**: normal; hover lightens the disc one surface step; active or selected gets the
  2 px `primary` ring; disabled drops to 40 % opacity and keeps the mark; locked and cooldown:
  n/a in this universe (skills grow, they do not lock).
- **Source of truth**: generated as a sheet per family, cut into PNG tiles named
  `icon-<family>-<subject>.png`; the sheet stays in canon as the family's reference and is
  passed as `--ref` for additions. SVG only for the engine's UI family.

Example: [status sheet](canon/style/icons-status.png).

## Machine block

`tokens.yaml` → `icons` (families, grid, sizes, construction, max colours, colours, background,
state colour placement).
