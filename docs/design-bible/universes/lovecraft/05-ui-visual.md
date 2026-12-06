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
take when this universe is loaded (`tokens.yaml`). The guiding image is a 1920s case file read
by lamp light: slate paper, typewritten ledger, brass only where you touch.

- **Typography** (decided from the mood, not from a mock): display face **Libre Caslon Text**
  (regular, italic for location names and the first line of a narration) for the scenario
  title, location names, act and ending titles and dialog titles; body face **Source Serif 4**
  400 with 600 for emphasis and labels, because the narrator is literary and the player reads
  more than they click; **Courier Prime** for the check log, the roll breakdown and the clock,
  the typewritten ledger of the case. All three are open-licence faces shipped with the app
  (`@fontsource`), fallbacks Georgia and Consolas. Scale 12 / 14 / 16 / 20 / 28 / 40, line
  height 1.5 (serif body), minimum body 14 px; tabular figures wherever numbers align (party
  cards, the sheet, the log); sentence case everywhere, no all-caps labels; small caps only
  in the display face for act titles.
- **Surfaces and frames**: panels are `surface` on `background`, raised panels and dialogs
  `surface_raised`; a 1 px `border` hairline, **corner radius 0–4** (`radius.sm` 0 for
  panels and bars, `md` 2 for buttons and inputs, `lg` 4 for dialogs and portraits): the
  corners of a card index, not of a phone app; **no drop shadows**, elevation is shown by the
  surface step only, three levels. Headers carry one hairline rule under them. No textures in
  CSS: the grain lives in the images.
- **Controls**: one look per control. Buttons 36 px high, 1 px `border`, `surface_raised`
  fill, radius 2; hover lightens the fill one surface step; active and selected get the 2 px
  `primary` ring with 1 px offset; disabled drops to 40 % opacity and keeps its label;
  **primary** is filled lamp brass with `background` text (9.0:1); **danger** is outlined in
  `semantic.error` with `error` text, never filled, because nothing in this interface shouts;
  the command rail and party cards use the engine's 44 px height. Inputs share the height
  and border; tabs are text with a 2 px `primary` underline; toggles are buttons with
  `aria-pressed`; no sliders except the engine's audio volumes. Health and sanity bars are
  6 px, square, track `surface_raised`, fill from `semantic.health.*` and
  `semantic.mental.*` by state, the number beside them in Courier Prime. Odds bands are
  plain text in `text`. The status bar clock is Courier Prime in `text_muted`.
- **Illustration meets UI**: portraits are hard-cropped squares on their own flat `surface`
  background with the 1 px hairline, so no frame is needed; a status icon disc may sit in the
  lower-right corner. The location image is hard-cropped 3:2 with the hairline and no
  vignette; the **hotspot rings** are the only chrome drawn over it: 44 px targets, a 2 px
  ring in `semantic.clue.*` (dashed for glimpsed, solid for available, thin at 60 % for
  resolved), a `surface` disc at 80 % under the glyph so the stamp mark reads on any part of
  the image. Item and enemy PNGs sit on the panel with their transparency; enemy cards in
  combat place the enemy over `surface` with the health bar below. The map of nodes is the
  engine's drawing on `background`; node cards use `surface` and the current node the
  `primary` ring.
- **Spacing**: unit 4 px, scale 4 / 8 / 12 / 16 / 24 / 32 / 48; panel padding 12, gutter
  between zones 8, 4 between list items, 24 above a narration paragraph.
- **Decoration budget**: hairlines and the stamp icons; nothing else. No ornamental frames,
  no corner flourishes, no paper textures or vignettes in CSS, no tentacle motifs anywhere.
  The one permitted flourish is the italic display face on a location name.
- **Empty, loading and error visuals**: an empty list or panel shows one muted sentence in
  `text_muted` ("Nothing here yet." / "Zatím nic.") and never an illustration; a loading
  panel shows its title and a hairline in `primary` pulsing at the engine's slow duration
  (content loads fast; no spinner); a broken or missing image shows the flat `surface`
  placeholder with a faint stamp mark (the engine's placeholder glyph in `text_muted`) and
  the subject name, the same placeholder the UI uses before an image exists; an error is text
  in `semantic.error` with the cross mark under the field or in a dialog (behaviour is the
  engine's 07). The sanity-loss moment has a visual twin for its stinger: the sanity bar steps
  down and the condition tag appears; no screen shake, no colour flash (engine 09).
- **Theme loading**: the engine reads this universe's `tokens.yaml` into CSS variables when
  the universe loads (engine README); the wireframe grey in `apps/game/src/styles.scss` is the
  fallback. No themed screenshot exists yet; the first one goes to `canon/ui/` and replaces
  the UI mock that calibration skipped.

## Machine block

`tokens.yaml` → `typography`, `spacing`, `radius`, `elevation`, `controls`,
`illustration_meets_ui`, `states`. These are the values the game's CSS variables are generated
from.
