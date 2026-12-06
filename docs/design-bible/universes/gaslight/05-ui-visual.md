# 05 UI visual

How the interface looks (behaviour is in 06–08).

## Decide

- **Typography**: display face, body face, monospace if any; type scale (sizes and line
  heights), weights used, minimum body size, how numbers are set (tabular figures?).
- **Surfaces and frames**: panel background, border style (none / line / ornamental frame),
  corner radius, shadow or none, how panels stack (elevation levels).
- **Controls**: button shapes and states (default, hover, active, disabled, danger, primary),
  toggles, sliders, inputs, lists, tabs. One canonical look per control.
- **Illustration meets UI**: how an image sits in a panel (hard crop, vignette, frame,
  feathered edge), whether UI chrome may overlap images, portrait frames.
- **Spacing**: base unit and the spacing scale; gutter and panel padding.
- **Decoration budget**: how much ornament is allowed and where (headers only? frames?).
- **Empty, loading and error visuals**: what an empty list, a loading panel and a broken image
  look like.

## Prose

The control structure, states and layout are the engine's (`../../05-ui-visual.md`,
`../../06-ux-layout.md`); this chapter is the **theme**: the values the engine's CSS variables
take when this universe is loaded (`tokens.yaml`). The guiding image is the calibrated UI mock
([canon/ui/ui-mock.png](canon/ui/ui-mock.png)): the department's reading room seen through
dark oak frames with brass corner plates, a ledger panel, engraved brass door plates for
buttons, and a brass clock ring without numerals. The theme takes the *grammar* of that mock
(two hairlines, oak and brass; matte chrome; bone-white text) and leaves the corner plates to
the icons.

- **Typography**: display face **Old Standard TT** (regular, italic for location names and
  the first line of a narration), a nineteenth-century Modern face with the high contrast of
  period title pages, for the scenario title, location names, act and ending titles and
  dialog titles; body face **Crimson Pro** 400 with 600 for emphasis and labels, an old-style
  book face that reads long narration without tiring; **Cutive Mono** for the check log, the
  roll breakdown and the clock, the department's typewritten ledger (a typewriter is period in
  1888 and sets the log apart from the painted narration). All three are open-licence faces
  shipped with the app (`@fontsource`), fallbacks Times New Roman, Georgia and Courier New.
  Scale 12 / 14 / 17 / 21 / 28 / 40 (Crimson Pro has a small x-height, so the body steps are
  one point larger than the sister skins), line height 1.5, minimum body 15 px; tabular
  figures wherever numbers align (party cards, the sheet, the log); sentence case everywhere,
  no all-caps labels; small caps only in the display face for act titles.
- **Surfaces and frames**: panels are `surface` on `background`, raised panels and dialogs
  `surface_raised`; a 1 px `border` hairline in dark oak, and for panel headers and portrait
  frames a second hairline of `primary` at 35 % (the brass fillet of the mock's frames; see
  `control_looks.brass_hairline`); **corner radius 0–3** (`radius.sm` 0 for panels and bars,
  `md` 2 for buttons and inputs, `lg` 3 for dialogs and portraits): the corners of a brass
  plate, not of a phone app; **no drop shadows**, elevation is shown by the surface step only,
  three levels. No textures in CSS: the canvas lives in the images.
- **Controls**: one look per control. Buttons 36 px high (`controls.button`), 1 px `border`,
  `surface_raised` fill, radius 2; hover lightens the fill one surface step; active and
  selected get the 2 px `primary` ring with 1 px offset (`controls.focus_ring`); disabled
  drops to 40 % opacity and keeps its label; **primary** is filled gaslight yellow with
  `background` text (10.1:1), the one lit plate on the screen; **danger** is outlined in
  `semantic.error` with `error` text, never filled, because nothing in this department
  shouts; the command rail and party cards use the engine's 44 px height. Inputs share the
  height and border; tabs are text with a 2 px `primary` underline; toggles are buttons with
  `aria-pressed`; no sliders except the engine's audio volumes. Health and composure bars are
  6 px, square, continuous (`controls.resource_bar`), track `surface_raised`, fill from
  `semantic.health.*` and `semantic.mental.*` by state, the number beside them in Cutive
  Mono; the mock's oxblood and violet bars became brick and lavender in the theme for
  contrast on the track. Odds bands are plain text in `text`. The status bar clock is Cutive
  Mono in `text_muted`, turning `warning` under an hour and `error` under thirty minutes
  (`controls.clock`).
- **Illustration meets UI**: portraits are hard-cropped squares on their own flat `surface`
  background inside the **double frame** (`controls.portrait_frame: double`: the oak hairline
  and the brass fillet), so no painted frame is needed; a status icon disc may sit in the
  lower-right corner. The location image is hard-cropped 3:2 with a single hairline
  (`controls.location_frame: line`) and no vignette; the **hotspot rings** are the only chrome
  drawn over it: 44 px targets, a 2 px ring in `semantic.clue.*` (dashed for glimpsed, a solid
  brass ring for available, thin at 60 % for resolved), a `surface` disc at 80 % under the
  glyph so the ornament reads on any part of the painting. Item and enemy PNGs sit on the
  panel with their transparency; enemy cards in combat place the enemy over `surface` with
  the health bar below. The map of nodes is the engine's drawing on `background`; node cards
  use `surface` and the current node the `primary` ring.
- **Spacing**: unit 4 px, scale 4 / 8 / 12 / 16 / 24 / 32 / 48; panel padding 12, gutter
  between zones 8, 4 between list items, 24 above a narration paragraph.
- **Decoration budget**: two hairlines (oak and brass) and the letterpress icons; nothing
  else. No corner plates, no ornamental borders, no canvas textures or vignettes in CSS, no
  gears, no sigils anywhere. The permitted flourishes are the italic display face on a
  location name and the brass fillet under a panel header.
- **Empty, loading and error visuals**: an empty list or panel shows one muted sentence in
  `text_muted` ("Nothing in the index." / "V rejstříku nic.") and never an illustration; a
  loading panel shows its title and a hairline in `primary` pulsing at the engine's slow
  duration (content loads fast; no spinner); a broken or missing image shows the flat
  `surface` placeholder with a solid hairline (`controls.placeholder`), a faint letterpress
  mark (the engine's placeholder glyph in `text_muted`) and the subject name; an error is text
  in `semantic.error` with the cross mark under the field or in a dialog (behaviour is the
  engine's 07). The composure-loss moment has a visual twin for its stinger: the composure bar
  steps down and the condition tag appears; no screen shake, no colour flash (engine 09).
- **Theme loading**: the engine reads this universe's `tokens.yaml` into CSS variables when
  the universe loads (`apps/game/scripts/build-themes.ts` → `public/themes/gaslight.json`);
  the wireframe grey in `apps/game/src/styles.scss` is the fallback. The first themed
  screenshot of the main menu and the location screen goes to `canon/ui/` next to the mock.

## Machine block

`tokens.yaml` → `typography`, `spacing`, `radius`, `elevation`, `controls` (the engine's
contract keys), `control_looks`, `illustration_meets_ui`, `states`. These are the values the
game's CSS variables are generated from.
