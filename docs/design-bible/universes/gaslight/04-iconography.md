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
families. They are the one place the bible leaves the oil of 01: icons are **flat letterpress
printer's ornaments**, the fleurons and cuts of a Victorian jobbing printer: one motif per
icon, one closed solid bone-white silhouette, **engraved inner cuts allowed** (the vessels of a
heart, the lid and iris of an eye, the rings of a lantern) as long as the outer silhouette
stays one shape, no outline, no secondary element, no texture, hard edges on a fully
transparent background (no glow, bloom, halo or vignette), no wash, no gradient, no shading,
at most two colours (bone white for the ornament, at most one small gaslight-yellow accent,
used only for a flame). Reason: a glazed oil icon has no silhouette at 16 px; a printer's
ornament does, and an ornament is what an 1888 ledger carries at the head of a page. Declared
as the `EXCEPTION for icons` sentence in `style-block.md`. Calibrated with a mixed sheet
(heart, candle, magnifying glass, bullseye lantern, key, eye): round 2 tried the plainer
construction of the sister universe (solid shapes with empty holes, no inner cuts) and the
author picked the **round-1 engraved sheet** instead, so the draft's "at most two cuts" became
"engraved cuts allowed" and `max_cuts` went to 5.

- **Families and subjects**
  - `attribute` (six, `attributes.yaml`), one ornament each: vigour (a clenched fist),
    dexterity (a hand with spread fingers), learning (a closed book with its clasp), nerve (the
    candle from the canon sheet), observation (the eye from the canon sheet), bearing (a top
    hat raised by a gloved hand as one silhouette).
  - `skill` (twelve, `skills.yaml`, grouped as in `skill-groups.yaml`), one ornament each:
    search (the magnifying glass from the canon sheet), occult lore (a ring with one gap, never
    a legible sigil), archive (a card drawer), locks (the key from the canon sheet), persuasion
    (an open hand palm up), intimidation (a raised cane), firearms (a revolver in profile),
    melee (a sword-cane drawn a hand's width), evasion (a leaning figure), stealth (a boot
    print), medicine (a bottle with a stopper), athletics (a running figure).
  - `status` (`conditions.yaml` plus overload): shaken (a head in profile with one zigzag cut),
    wounded (a forearm with two bandage cuts), old wound (the heart from the canon sheet with
    one crack), nightmares (a closed eye, one lid cut), aiming (the revolver), overloaded (a
    bent figure under a trunk as one shape), veiled (a face behind a net veil, the cuts as the
    net), sedated (a square-shouldered bottle with its stopper lying on its side, one
    silhouette; added 2026-12-07 with the `sedated` condition). New conditions join the family
    with the same rules. Produced 2026-12-07: shaken, wounded, old wound, nightmares, aiming,
    sedated (the conditions in `conditions.yaml`); overloaded and veiled wait for their
    conditions. The sheet prompt must say "completely flat, no shading, no relief, no bevel"
    or the ornaments come back as shaded relief.
  - `background` (five, `backgrounds.yaml`) and `perk` (the eight without a requirement or
    brought by a background that a card shows, `perks.yaml`), added 2026-12-26, one ornament
    each. Backgrounds: reading-room (a stack of three ledgers with a ribbon), colonial-nco (a
    sun helmet in profile), asylum-doctor (a Gladstone bag), street-child (a cloth cap),
    fleet-street (a plate camera on its tripod). Perks: sickroom-hands (an open pocket watch,
    blank dial), steady-hand (a target of three rings), light-step (a feather),
    latin-and-greek (an Ionic column), sergeants-stare (three chevrons), hard-to-kill (a
    sitting cat), cool-head (a door standing half open), aunts-allowance (a coin purse).
    Sheets `icons-background.png` (its sixth cell is the chevrons), `icons-perk.png` and
    `icons-perk-2.png` (3 x 1; the horseshoe and the hourglass on it are uncut spares).
  - `clue` (three): the hotspot glyphs for glimpsed (no glyph, the dashed ring alone),
    available (a question mark drawn as an ornament, the one exception to "no letters" because
    it is punctuation inside the UI, not in an image), resolved (a check mark). The ring itself
    is CSS (05) and is brass (`primary`) when available.
- **Grid and sizes**: designed at 64 px in a 1536 × 1024 sheet (3 × 2 cells of 512 px, cut and
  downsized with Pillow; the clue family is 3 × 1), 6 px padding, displayed at 16, 24 and
  32 px.
- **Construction**: silhouette first; one closed filled shape per icon, no stroke, no outline,
  no second element beside it; engraved cuts inside the shape are allowed and should be the
  kind a wood engraver would make (vessels, a lid, a ring, a flame's teardrop), at most five
  and none thinner than 2 px at 64; frontal or strict profile, no perspective, no ground
  shadow; hard edges, no glow or halo; at most two colours and the gaslight accent only for a
  flame.
- **Post-processing**: the model paints a faint semi-transparent haze around transparent
  subjects (9 % of pixels under alpha 64 on the canon sheet); icon sheets get an alpha cleanup
  with Pillow (alpha below 40 to 0, 40–199 rescaled, 200 and above to 255) before cutting,
  recorded in `post_processing` of the `.gen.json`.
- **Backgrounds**: none on the sheet. The UI places status icons on a `surface_raised` disc
  in the corner of a portrait and on the party card; attribute and skill icons sit bare in
  front of their label on the character sheet; clue glyphs sit inside their ring over the
  location image.
- **Colour**: the ornament is always bone white; the semantic colour of 02 lives on the disc,
  the ring or the badge, never inside the ornament, so one icon serves every state. A trauma
  condition (old wound, nightmares, veiled) gets a `semantic.negative` hairline on its disc;
  aiming gets a `semantic.positive` one.
- **States**: normal; hover lightens the disc one surface step; active or selected gets the
  2 px `primary` ring; disabled drops to 40 % opacity and keeps the ornament; locked and
  cooldown: n/a in this universe (skills grow, they do not lock).
- **Source of truth**: generated as a sheet per family, cut into PNG tiles named
  `icon-<family>-<subject>.png`; the sheet stays in canon as the family's reference and is
  passed as `--ref` for additions. SVG only for the engine's UI family.

Example: [icon sheet](canon/style/icons.png).

## Machine block

`tokens.yaml` → `icons` (families, grid, sizes, construction, max colours, colours, background,
state colour placement).
