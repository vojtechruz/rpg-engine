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

### Contrast

Text 4.5:1 against its surface, UI controls and focus ring 3:1; muted text is still 4.5:1.
Decorative low contrast is allowed only on the map image behind nodes and on frames.
Every universe checks its palette against these ratios in its 02.

### Colour independence (audit of 02)

| Meaning | Colour | Second cue |
| --- | --- | --- |
| check outcome | `check.*` rule in the log | the degree is written in words ("success", "partial") |
| resource change | `positive` / `negative` | sign and number |
| health state | bar colour | numbers next to the bar |
| clue state | hotspot ring | glyph `?` or check mark, dashed ring, disabled state, label in the tooltip |
| current map node | `accent` | "You are here" line |
| acting character | `accent` tag | "acting" label |
| error | `error` text | the error bar position and the Dismiss button |

### Text size

Body 14 px minimum; the layout tolerates browser zoom to 150 % at 1280 px by scrolling
horizontally; a text-size setting is deferred.

### Reduced motion

Under `prefers-reduced-motion` all transitions are cut to 0 ms; nothing is conveyed by motion
alone, so nothing is lost.

### Screen readers

Scope: menus, settings, creation and all action buttons are labelled (hotspots carry
`aria-label` with the clue label or the glimpsed text). Alt text source: the content name of
the location, item, enemy or character in the current language. A live region for the log and
the error bar is deferred (trigger: first screen-reader test session).

### Timing

Deadlines are game time and advance only with actions; nothing real-time. The narrator bar
stays until the line ends or Stop; no auto-closing messages.

### Audio independence

Every narrator line is shown as text in the narrator bar; the game is fully playable muted,
and the narrator is off by default. Universe audio (11) adds cues, never information.

### Motion language

Durations fast 120 ms (hover, focus), normal 200 ms (panel focus, selection), slow 320 ms
(bar fills, ending screen fade-in); easing ease-out. What animates: hover and active states,
the focus panel appearing, bar fills, the ending screen. What never animates: images, text,
layout shifts. Damage numbers and effects are deferred to a universe that wants them.

## Machine block

`tokens.yaml -> accessibility`, `tokens.yaml -> motion`.
