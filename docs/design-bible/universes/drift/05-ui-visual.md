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

Control structure, zones and behaviour are the engine's ([engine 05](../../05-ui-visual.md)
to [07](../../07-ux-behavior.md)); this chapter is the *Silent Orbit* theme: how the engine's
controls look when this universe is loaded. The location mock in canon
([`ui-mock-location.png`](canon/style/ui-mock-location.png)) is the look reference; the layout
in it is illustrative, the engine's 06 decides zones.

### Typography

An instrument panel, so one humanist-grotesque family with a true monospace sibling, all open
licence and shipped with the app: **display** `IBM Plex Sans Condensed` 600, set in capitals
with 6 % letter-spacing for the status bar labels, panel titles and tab names (placard
lettering); **body** `IBM Plex Sans` 400, 600 for emphasis and labels; **mono** `IBM Plex Mono`
for every number with a unit: the clock, minutes left, odds, kilograms, health and power
digits, the roll breakdown in the log. Fallbacks `Segoe UI` / `system-ui` and `Consolas`.
Scale 12 / 14 / 16 / 20 / 28 / 40, line height 1.4, minimum body 14 px. Tabular figures
everywhere a number can change width; units are set in `text_muted` after a thin space.

### Surfaces, frames, elevation, radius

Panels are `surface` on `background`, raised panels and dialogs `surface_raised`; a 1 px
`border` seam, **corner radius 2 px** (`radius.md`; `sm` is 0, `lg` 4), **no shadows**:
elevation is shown by the surface step alone, three levels. A raised panel may add a 1 px top
edge in `secondary` (the machined edge of 01). The active element takes a 2 px `primary`
ring. Headers carry a single hairline in `border`. Status lamps: a 6 px square in `primary`
(on), `secondary` (off) or `accent` (alarm) next to a label; they are the one ornament.

### Controls

One look per control, from the mock:

- **Button**: 36 px high, `surface_raised` fill, 1 px `border`, radius 2; hover lifts the border
  to `text_muted`; active and selected get the `primary` ring and `primary` text; disabled drops
  to 40 % opacity and keeps its label; **primary** is filled `primary` with `background` text;
  **danger** is filled `accent` with `background` text. Rail buttons and exits are 44 px and
  full width with a chevron at the right edge; the minutes cost sits in mono before the chevron.
- **Inputs** share the height and border; focus is the `primary` ring.
- **Tabs**: display-face capitals with a 2 px `primary` underline on the active tab.
- **Toggles** (narrator on/off): a button with `aria-pressed` and a status lamp.
- **Lists and cards**: 1 px `border` rows, selected row `surface_raised` with the ring.
- **Bars**: the air bar in the status bar and the health and power bars are **segmented**:
  one 8 px segment per point (or per 10 minutes for air), 2 px gaps, square ends, 1 px
  `border` around the track, fill in the semantic colour (health ladder); the number in mono
  after the bar.
- **Tags**: conditions, item kinds, check outcomes: 1 px border and text in the semantic
  colour, radius 0, 11–12 px capitals; the check outcome tag carries the outcome word.
- **Clock**: mono digits, `text` normally, `health.low` under 60 min, `health.critical`
  under 30 (02, 11).
- No sliders in v1 except the engine's volume controls, which use the same track as the bars.

### Illustration meets UI

Images are hard-cropped into 1 px `border` panels; no vignette, no feathered edge, no frame
art. Portraits are square, on their own flat `surface` background, so a crew row is a row of
identical tiles; status icons overlay the lower right corner on a `surface` tile. Items and
enemies sit on panels with their transparency. The location image fills its panel 3:2;
**hotspots** are 44 px rings, 2 px stroke: `clue.available` ring with a `surface` core and the
question glyph, `primary` when active, `clue.resolved` dim ring with the check glyph; glimpsed
hotspots are not rendered in this universe. UI chrome never overlaps an image except hotspots
and the status tile.

### Spacing and decoration budget

Spacing scale per the engine's tokens (4 px unit). Decoration budget: **none** beyond hairline
rules, status lamps and the monoline icons; one exception: a destructive or blocking dialog may
carry a 4 px band of plain diagonal hazard stripes (`accent` on `surface_raised`) along its top
edge, at most one per screen. The images carry the atmosphere; the chrome is an instrument.

### Empty, loading and error visuals

An empty list shows one sentence in `text_muted` and never an illustration. A loading panel
shows its title and a 1 px `primary` hairline sweeping across the panel top at
`motion.durations.slow` (an instrument scan; static under reduced motion). A missing or broken
image shows a flat `surface` placeholder with the item-category or hatch glyph in `text_muted`
and the subject name; it is the same placeholder the UI uses before an image exists. An inline
error is text in `error` with the cross icon under the field; a blocking error is the engine's
dialog with the hazard band.

## Machine block

`tokens.yaml` → `typography`, `spacing`, `radius`, `elevation`, `controls`. These are the
values the game's CSS variables are generated from.
