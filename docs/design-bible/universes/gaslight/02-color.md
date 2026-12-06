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

Nine roles. The palette is the one the winners were painted in, so UI and illustrations share
it by construction: the panels are the soot brown the portraits sit on, the primary is the
gas flame, the accent is the lodge's violet.

| Token | Role | Where |
| --- | --- | --- |
| `background` | lamp black | page, darkness behind everything, the map ground |
| `surface` | soot brown | panels, the flat portrait background |
| `surface_raised` | raised soot (warm) | dialogs, hovered rows, icon discs on portraits |
| `text` | bone white | body text, the lightest value anywhere |
| `text_muted` | faded bone | secondary text, disabled labels, resolved clues |
| `primary` | gaslight yellow | the flame of every image; primary button, focus ring, selection, available clue, the brass fillet of frames |
| `secondary` | fog green-grey | the fill light; secondary controls, quiet image borders |
| `accent` | ether violet | the one occult colour: composure events, anything of the lodges; **never a control** |
| `border` | dark oak | panel edges, dividers, bar tracks |

Rationale: the interface is lit the way the images are and built from the department's
furniture. Gaslight yellow is both the lamp and "you can act here"; fog grey is both the
shadow and the quiet control; ether violet is reserved so that when it appears the player's
eye goes to it, as it does to the disc on the lodge member's chest. Forbidden: pure black,
pure white, any saturated blue, green or red as a control colour, any gradient in UI chrome,
copper-and-sepia steampunk tints.

### Illustration palette

Images may use the base palette plus `oxblood` (`color.illustration.allowed_accents`: lamp,
ether, oxblood, fog). **Saturation never above 55 %** except the lamp flames and the single
ether-violet accent; values stay between 3 % and 92 %, so nothing is pure black or white.
One warm umber family per image with the fog as the only large cold area. Ether violet is
rationed to one small matte object per image where the occult is present and is absent
otherwise; oxblood is dry and dark (a curtain, a cab's lining, old blood on a slab), never
wet red. Skin, oak and brass live between `surface` and `text`; green baize and the fog are
the only greens.

### Semantic colours

Every meaning has a second cue (engine 09): mark, label, sign or ring style.

| Meaning | Token | Second cue |
| --- | --- | --- |
| positive change (healing, composure regained) | `semantic.positive` (moss) | `+` sign, log verb |
| negative change (damage, composure lost) | `semantic.negative` (brick) | `−` sign, log verb |
| neutral | `semantic.neutral` (faded bone) | none needed |
| info | `semantic.info` (pale fog) | log line without mark |
| success | `semantic.success` (= positive) | check mark |
| warning | `semantic.warning` (= primary lamp) | triangle mark |
| error | `semantic.error` (= negative) | cross mark, dialog |
| health full / low / critical | `semantic.health.*` (moss, lamp, brick) | bar length, number |
| composure full / low / critical | `semantic.mental.*` (ether lavender, mauve, dim rose) | bar length, number; the bar sits under the health bar in a different hue family so the two never read as one; it is the UI's cousin of the accent, which is why composure loss is the one place the violet family enters the chrome |
| check outcome critical / success / partial / failure / fumble | `semantic.check.*` (bright lamp, moss, lamp, brick, light brick) | the outcome word in the log line, a mark; fumble lines also get a tinted row and the torn-ledger mark |
| clue glimpsed / available / resolved | `semantic.clue.*` (fog, lamp, faded bone) | ring style: dashed with no glyph / solid brass ring with `?` / thin at 60 % with `✓` |

Odds bands (very unlikely … almost certain) are words in `text` and carry no colour of their
own; a band is never red or green, the department states odds, it does not judge them.
Rarity: n/a, this universe has no rarity tiers (item kinds are told by icon family and label).
Damage types: n/a (only health and composure exist). Factions: n/a; the lodges are marked by
the accent in illustrations, never by UI colour.

### Dark and light mode

One mode, the gaslit dark theme (`color.modes: [dark]`). A light "daylight ledger" theme
(bone paper background, soot text, the same lamp and ether) is deferred until the engine's
theme loader supports a second mode; it would flip `background`/`surface`/`text` and keep
`primary`, `accent` and the semantic set.

### Colour-blind safety

Positive and negative differ in lightness as well as hue (moss is darker than brick on every
surface); warning lamp is lighter than both; the composure scale is lavender-to-rose, so a
health and a composure bar at the same length still differ in lightness. Contrast checked
with the build's own pairs (`apps/game/src/app/theme/contrast.ts`) while setting the values
(2026-12-07): `text` ≥ 10.1:1 and `text_muted` ≥ 4.97:1 on all three surfaces; every
semantic colour used as text reaches ≥ 5.7:1 on `surface`; the lamp-black label on a
primary button reaches 10.1:1 and on the accent 5.4:1; every bar fill reaches ≥ 5.3:1 on its
track; `clue.glimpsed` is a ring, not text, at 4.3:1 (UI minimum 3:1).

## Machine block

`tokens.yaml` → `color.base`, `color.illustration`, `color.semantic`. Keep the hex values only
there; chapters refer to token names.
