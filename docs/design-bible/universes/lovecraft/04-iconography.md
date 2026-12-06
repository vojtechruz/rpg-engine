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
rubber-stamp or woodcut marks**, solid old-paper shapes with slightly rough stamped edges, no
wash, no gradient, no shading, at most two colours (old paper for the mark, lamp brass for one
detail). Reason: a smudged charcoal icon has no silhouette at 16 px; a stamp does, and a stamp
is what a 1920s archive puts on paper. Declared as the `EXCEPTION for icons` sentence in
`style-block.md`; calibrated with the status sheet in round 1.

- **Families and subjects**
  - `attribute` (six, `attributes.yaml`): strength (a clenched fist), agility (a hand with
    spread fingers), intellect (an open book), will (an upright candle flame, the only brass
    detail), perception (an open eye), charisma (two profiles facing each other).
  - `skill` (twelve, `skills.yaml`, grouped as in `skill-groups.yaml`): spot (a magnifying
    lens), occultism (a chalk circle with a gap, never a legible sigil), library use (a card
    drawer), lockpicking (a key and a pick crossed), persuasion (a hand palm up), intimidation
    (a raised fist), firearms (the revolver profile from the status sheet), melee (a knife),
    dodge (a stepping figure), stealth (a shoe print), medicine (a rolled bandage), athletics
    (a running figure).
  - `status` (`conditions.yaml` plus overload): the calibrated sheet: shaken, wounded, old
    wound, nightmares, aiming, overloaded. New conditions join the family with the same rules.
  - `clue` (three): the hotspot glyphs for glimpsed (no glyph, the dashed ring alone),
    available (a question mark drawn as a stamped shape, the one exception to "no letters"
    because it is punctuation inside the UI, not in an image), resolved (a check mark). The
    ring itself is CSS (05).
- **Grid and sizes**: designed at 64 px in a 1024 px sheet (3 × 2 cells of 341 px, cut and
  downsized with Pillow; the clue family is 3 × 1), 6 px padding, displayed at 16, 24 and
  32 px.
- **Construction**: silhouette first; filled shapes, no stroke, no outline; frontal or strict
  profile, no perspective, no ground shadow; rough stamped edge is the only texture; at most
  two colours and the brass detail is optional.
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
