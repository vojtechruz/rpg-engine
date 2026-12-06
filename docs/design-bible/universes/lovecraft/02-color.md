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

The roles are the engine's (`../../02-color.md`); this chapter gives the universe's values and
the reasoning. Hex values live only in `tokens.yaml` → `color`.

### Base palette

Nine roles. The palette is the one the winners were drawn in, so UI and illustrations share
it by construction: the panels are the slate the portraits are drawn on, the primary is the
lamp.

| Token | Role | Where |
| --- | --- | --- |
| `background` | wet slate | page, darkness behind everything, the map ground |
| `surface` | slate surface | panels, the flat portrait background |
| `surface_raised` | raised slate | dialogs, hovered rows, icon discs on portraits |
| `text` | old paper | body text, the lightest value anywhere |
| `text_muted` | faded paper | secondary text, disabled labels, resolved clues |
| `primary` | lamp brass | the key light of every image; primary button, focus ring, selection, available clue |
| `secondary` | fog grey | the fill light; secondary controls, quiet image borders |
| `accent` | tide green | the one wrong colour: sanity events, anything of the Order; **never a control** |
| `border` | hairline | panel edges, dividers, bar tracks |

Rationale: the interface is lit the way the images are. Amber is both the lamp and "you can
act here"; fog grey is both the shadow and the quiet control; tide green is reserved so that
when it appears the player's eye goes to it. Forbidden: pure black, pure white, any saturated
blue or green as a control colour, any gradient in UI chrome.

### Illustration palette

Images may use the base palette plus `dried blood` (`color.illustration.allowed_accents`).
**Saturation never above 55 %** except the lamp flame and the single tide-green accent;
values stay between 4 % and 90 %, so nothing is pure black or paper white. One tone family
per image (cold grey with sepia); colour is a tint. Tide green is rationed to one small
element per image (a sheen, a stain, a thread); dried blood is dry and dark, never wet red.
Skin, wood and brass live between `surface` and `text`.

### Semantic colours

Every meaning has a second cue (engine 09): mark, label, sign or ring style.

| Meaning | Token | Second cue |
| --- | --- | --- |
| positive change (healing, sanity regained) | `semantic.positive` (sage) | `+` sign, log verb |
| negative change (damage, sanity lost) | `semantic.negative` (brick) | `−` sign, log verb |
| neutral | `semantic.neutral` (faded paper) | none needed |
| info | `semantic.info` (pale fog blue) | log line without mark |
| success | `semantic.success` (= positive) | check mark |
| warning | `semantic.warning` (= primary lamp) | triangle mark |
| error | `semantic.error` (= negative) | cross mark, dialog |
| health full / low / critical | `semantic.health.*` (sage, lamp, brick) | bar length, number |
| sanity full / low / critical | `semantic.mental.*` (lavender, mauve, dim magenta) | bar length, number; the bar sits under the health bar and has a different hue family so the two never read as one |
| check outcome critical / success / partial / failure / fumble | `semantic.check.*` (bright lamp, sage, lamp, brick, light brick) | the outcome word in the log line, a mark; fumble lines also get a tinted row and the paper-tear mark |
| clue glimpsed / available / resolved | `semantic.clue.*` (fog, lamp, faded paper) | ring style: dashed with no glyph / solid with `?` / thin at 60 % with `✓` |

Odds bands (very unlikely … almost certain) are words in `text` and carry no colour of their
own; a band is never red or green, the game states odds, it does not judge them. Rarity: n/a,
this universe has no rarity tiers (item kinds are told by icon family and label). Damage
types: n/a (only health and sanity exist). Factions: n/a; the Order is marked by the accent in
illustrations, never by UI colour.

### Dark and light mode

One mode, the damp dark theme (`color.modes: [dark]`). A light "daylight case file" theme
(paper background, slate text, the same lamp and tide) is deferred until the engine's theme
loader supports a second mode; it would flip `background`/`surface`/`text` and keep
`primary`, `accent` and the semantic set.

### Colour-blind safety

Positive and negative differ in lightness as well as hue (sage is darker than brick on every
surface); warning amber is lighter than both; the sanity scale is lavender-to-magenta, so a
health and a sanity bar at the same length still differ in lightness. Contrast checked with
the WCAG formula while setting the values (2026-12-06): `text` ≥ 8.9:1 and `text_muted`
≥ 4.1:1 on all three surfaces (`text_muted` is not used for body text on `surface_raised`);
every semantic colour used as text reaches ≥ 4.5:1 on `surface` and `surface_raised` except
`clue.glimpsed`, which is a ring, not text, at 3.8:1 (UI minimum 3:1); `negative`/`error`
were lightened from the painting brick to pass on `surface_raised`.

## Machine block

`tokens.yaml` → `color.base`, `color.illustration`, `color.semantic`. Keep the hex values only
there; chapters refer to token names.
