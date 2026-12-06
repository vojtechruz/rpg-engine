# 02 Colour

## Decide

- **Base palette**: 5–9 colours with roles (background, surface, primary, secondary, accent,
  neutral light/dark). Hex values live in `tokens.yaml` and are the *same* values the UI code
  uses and that prompts quote.
- **Illustration palette**: the broader set images may use, and the rule for saturation and
  value range (e.g. "nothing above 80 % saturation except magic").
- **Semantic colours**: meaning must be readable from colour alone *and* from a second cue
  (icon, label, shape). Minimum set:
  - positive / negative / neutral change (healing vs damage, gain vs loss),
  - info / warning / error / success feedback,
  - rarity or quality tiers,
  - damage or effect types if the game has them,
  - factions or sides if the game has them,
  - health / resource states (full, low, critical).
- **Dark and light mode**: is there one mode or two? If two, which tokens flip.
- **Colour-blind safety**: every semantic pair must differ in lightness, not only hue.

## Prose

Roles are the engine's ([engine 02](../../02-color.md)); this chapter gives *Silent Orbit* its
values. Hex values live only in `tokens.yaml` → `color`; the same values were quoted in the
style block that produced the calibration winners, so UI and illustrations share the palette by
construction.

### Base palette

| Token | Role | Where |
| --- | --- | --- |
| `background` | void blue-black | page, the shadow side of every image, the map panel |
| `surface` | hull panel | panels, the portrait background |
| `surface_raised` | raised panel | dialogs, hovered rows, buttons, the status tile on a portrait |
| `text` | frost white | body text; also the icon stroke |
| `text_muted` | fogged white | secondary text, units, disabled labels |
| `primary` | ice cyan | instrument light in the images; the interactive colour of the UI: primary button, focus ring, selected item, active hotspot, the air bar while air is fine |
| `secondary` | steel | quiet controls, inactive borders, the unlit state of lamps |
| `accent` | signal orange | the emergency light and hazard paint in the images; danger controls and the one warm thing on a screen |
| `border` | panel seam | 1 px panel edges and dividers |

Rationale: the UI is an instrument panel lit the way the station is. Panels are the unlit hull
the portraits are painted against; cyan is both the instrument that still runs and "you can
act here"; orange is both the emergency lamp and "this will cost you". Forbidden: pure black
(the void is blue), pure white (frost is cool), any green or purple as a UI accent (green is
reserved for positive meaning below; purple does not exist in this universe).

### Illustration palette

Images use the base palette plus hull grey, the orange of hazard paint and a dull teal for
status lights that read "nominal" (`color.illustration.allowed_accents`). **Saturation never
above 70 %** except instrument, emergency and tool-tip lights, which are the only places a
saturated colour appears, and always small. Values stay between 4 % and 92 %: no pure black,
no paper white; frost is the brightest thing in a room. Red appears only as a lock or warning
lamp, never as a surface.

### Semantic colours

Every meaning has a second cue (engine 09): icon, sign, label or tag shape. Values in
`tokens.yaml` → `color.semantic`.

| Meaning | Token | Second cue |
| --- | --- | --- |
| positive change (healing, power gained, air) | `semantic.positive` (teal) | `+` sign and unit in the log |
| negative change (damage, power lost, minutes spent) | `semantic.negative` (hot salmon) | `−` sign and unit |
| neutral | `semantic.neutral` (= `text_muted`) | none needed |
| info | `semantic.info` (= `primary`) | plain log line |
| success | `semantic.success` (= positive) | check mark |
| warning | `semantic.warning` (amber) | triangle icon, the suit tone |
| error | `semantic.error` (= negative) | cross icon, dialog |
| health full / low / critical | `semantic.health.*` (teal / amber / red-orange) | segment count and the number |
| check critical / success / partial / failure / fumble | `semantic.check.*` (frost cyan / teal / amber / salmon / deep red) | the outcome word on the tag; critical adds a double mark, fumble a double cross |
| clue glimpsed / available / resolved | `semantic.clue.*` (steel / ice cyan / dim teal) | hotspot ring: this universe never shows glimpsed clues (`showGlimpsedClues: false`), so `glimpsed` is provided for the contract and never rendered; available is a bright ring, resolved a dim ring with a check |

Mental resource: **n/a**, the universe has `health` only, so `color.semantic.mental` is
omitted. Rarity: **n/a**, items have kinds, not tiers; the key is omitted and the inventory
shows the kind as a tag. Damage types: n/a. Factions: n/a; drones and scavengers are told from
the crew by silhouette and position.

The clock is a semantic surface of its own in this universe: it uses the health ladder
(`health.full` while more than 60 min of air remain, `health.low` under 60, `health.critical`
under 30; thresholds match the timed event and the tension layers of 11).

### Dark and light mode

One mode, dark (`color.modes: [dark]`). The station has no lit state; even after power
returns the screens stay instruments on dark panels. A light theme is not planned.

### Colour-blind safety

Every semantic pair differs in lightness, not only hue, checked with the WCAG relative
luminance while setting the values: critical health is the darkest of the ladder, failure
salmon is darker than positive teal, warning amber is the lightest, and fumble deep red is
darker still than failure. All text tokens reach at least 4.5:1 on all three surfaces;
`text_muted` was set at the darkest value that still passes on `surface_raised`. The filled
accent (danger) button uses `background` as its text colour because frost white on signal
orange does not pass.

## Machine block

`tokens.yaml` → `color.base`, `color.illustration`, `color.semantic`. Keep the hex values only
there; chapters refer to token names.
