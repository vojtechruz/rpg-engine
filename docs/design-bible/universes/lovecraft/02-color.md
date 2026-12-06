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

<!-- Palette rationale, where each role is used, the saturation rule, forbidden combinations. -->

## Machine block

`tokens.yaml` → `color.base`, `color.illustration`, `color.semantic`. Keep the hex values only
there; chapters refer to token names.
