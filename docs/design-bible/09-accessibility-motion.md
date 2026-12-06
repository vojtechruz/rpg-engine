# 09 Accessibility and motion

## Decide

- **Contrast**: minimum ratios for text and for UI controls; where decorative low contrast is
  allowed (never on information).
- **Colour independence**: every meaning carried by colour has a second cue (icon, label,
  pattern, position). Audit list of semantic colours from 02.
- **Text size**: minimum body size, whether the player can scale text, what breaks at 150 %.
- **Reduced motion**: which animations are off under `prefers-reduced-motion`; nothing
  essential may be conveyed by motion alone.
- **Screen readers**: how far the game goes (full support, menus only, none) and what that
  means for images (alt text source) and live regions (combat log).
- **Timing**: anything timed (dialog auto-close, turn timers) can be extended or disabled.
- **Audio independence**: no information is carried by sound alone; every informative cue
  has a visual twin, voice has captions, and the game is fully playable muted (details in 11).
- **Motion**: for now static imagery; still decide the motion language for UI (durations,
  easing, what animates: panels, hover, feedback, damage numbers) so later additions stay
  consistent.

## Prose

<!-- Decisions and the audit table. -->

## Machine block

`tokens.yaml` → `accessibility` (contrast minimums, text scale range) and `motion`
(durations, easing names).
