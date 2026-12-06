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

The engine decides the **roles**; every universe gives the **values** in its `tokens.yaml`
(`color.base`, `color.semantic`, `color.illustration`). The app maps the roles to CSS custom
properties when a universe loads; the grey wireframe values in `apps/game/src/styles.scss`
are the fallback for a universe without a bible.

### Base roles

| Role | Used for |
| --- | --- |
| `background` | page behind panels |
| `surface` | panels, cards, buttons |
| `surface_raised` | the focused panel (pending dialogue or event), selected cards |
| `text`, `text_muted` | body text; costs, odds, hints and secondary lines |
| `primary` | the one recommended action per screen (filled button), selection outline |
| `secondary` | tags, inactive navigation |
| `accent` | the thing the player should look at next: current map node, acting character |
| `border` | panel and button lines |

### Semantic roles

Meaning must be readable from colour **and** from a second cue (label, glyph, position);
the audit is in 09. Every universe supplies all of these except `mental`, which exists only
when the universe has a mental resource.

| Group | Roles | Where the UI uses them |
| --- | --- | --- |
| change | `positive`, `negative`, `neutral` | resource deltas in the log, skill growth |
| feedback | `info`, `success`, `warning`, `error` | log lines, the error bar, validation text |
| `health` | `full`, `low`, `critical` | health bars (party cards, combat cards) above 50 %, at or below 50 %, at or below 25 % |
| `mental` | `full`, `low`, `critical` | the mental resource bar with the same thresholds |
| `check` | `critical`, `success`, `partial`, `failure`, `fumble` | the left rule of a check result in the log |
| `clue` | `glimpsed`, `available`, `resolved` | hotspot ring and glyph on the location image |

Rarity tiers, damage types and factions are **n/a**: the content model has none of them; a
universe that adds them proposes the role through `framework/process/propagation.md`.

### Illustration palette

A universe states the saturation ceiling, value range and allowed accents its images may use;
the style block quotes them. The engine only requires that semantic colours stay readable
on top of any location image: hotspots sit on a `surface` disc, never directly on the image.

### Modes

One mode per universe, chosen by the universe (a dark horror universe and a bright one may
differ). A light/dark switch is **deferred** until a universe asks for two modes.

### Colour-blind safety

Every semantic pair that can appear side by side (`positive`/`negative`, `success`/`failure`,
`health.full`/`health.critical`, `clue.available`/`clue.resolved`) must differ in lightness by
at least 20 % L, not only in hue; the universe records the check in its 02.

## Machine block

Role names above are the keys of `color.semantic` and `color.base` in every universe
`tokens.yaml`; the engine `tokens.yaml -> color_roles` lists them for validation.
