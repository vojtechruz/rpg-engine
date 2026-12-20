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
- **Motion language**: durations, easing, what animates in the UI (panels, hover, feedback,
  damage numbers) so additions stay consistent.
- **Living stills** (0.5.0): whether location and scene paintings move at all, and how, per
  kind from 03: shader ambience as the default on every still, image-to-video loops only on
  screens the bible names (title, selected locations), settle clips for which events, parallax
  for which scenes. Decide the budget: one decoding video loop on screen at a time, the size
  cap per clip (default 1 MB per 5 to 6 s), the quality setting the player gets (video and
  shaders on, off, quality level) and the target devices it is tuned for, and the fallbacks:
  under reduced motion a loop shows its poster, a settle shows its end still, ambience and
  parallax rest; the still is always the poster and the first thing painted, the video joins
  it with a short crossfade so nothing pops.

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

### Moving between paintings (decided 2026-12-12)

A change of location is not a redraw. Inside one place a room **dissolves** into the next: the
new painting fades in over the one just left in 1.5 x `slow`. A journey to another place (over
the map or by an exit that leaves the place) **comes up out of the dark** in 3 x `slow`. The
clue marks follow the painting after `slow`. Coming back to the same painting from the map or
the sheets changes nothing. Under reduced motion the painting is simply there.

### Reduced motion

Under `prefers-reduced-motion` all transitions are cut to 0 ms; nothing is conveyed by motion
alone, so nothing is lost. The needle of a check (06) stands on the roll at once and the outcome
is not held back; the needle and its number are hidden from assistive technology, the words of
the outcome carry the result. Living stills (below) rest too: a loop shows its poster, ambience
shows the still. In a fight nothing shakes or sways: a hit turns the edge of the medallion and
of the token the colour of harm for 600 ms, a miss is told by the line of the strike alone.

### Screen readers

Scope: menus, settings, creation and all action buttons are labelled (hotspots carry
`aria-label` with the clue label, followed by "examined" once the mark is greyed). Alt text source: the content name of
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
the focus panel appearing, bar fills, the ending screen. What never animates: text, layout
shifts, portraits, items, icons, the map. Paintings move only as living stills below, never
as UI. Damage numbers and effects are deferred to a universe that wants them.

**The fight's own motion (2026-12-19, party 2026-12-20).** Procedural only, no drawn frames. An
enemy's figure breathes, leans in when it strikes, shakes and flashes when it is hit (420 ms),
sways aside when it is missed (340 ms) and drops when it falls. The party has no figures in the
scene, so a member shows the same on the medallion in the party strip and on the token in the
order row: hit, the round shakes and its edge turns the colour of harm; missed, it sways aside.
A miss moves because an attack that did nothing must still be seen to have happened; each
motion has its sound (11). The same participant hit twice in a row moves twice.

### Living stills (0.5.0, decided 2026-12-07)

Decided from the framework's image-to-video research and bake-off
(`framework/docs/image-animation-tools-analysis.md`): the paintings may breathe, the interface
may not, and the controls stay the same in every universe.

- **Default**: every `scene` and `location` still gets **shader ambience**
  (`location_ambience`, PixiJS 8 over the untouched WebP): fog, water, lamp and candle glow,
  dust, stars, on one master period. It needs no video decoder and runs on every screen that
  shows a painting (title, settings, location).
- **Video loops** (`location_loop`) only on the **title scene pool** of each universe and on a
  short list of locations a universe names in its README when they are painted (empty for all
  three skins on 2026-12-07; candidates are stills whose motion is inherent: harbour water and
  fog in lovecraft, the station's drifting star field in drift, river mist and gas flame in
  gaslight). The settings pool stays ambience. Settle clips, parallax layers and depth maps
  are deferred (03). Portraits stay still.
- **Budget**: one decoding video loop on screen at a time (the title and the location screen
  each show one painting, so one loop); 1 MB per 5 s clip, VP9 with H.264 fallback, muted,
  `playsInline`, preloaded only for the screen being shown. Shader ambience is cheap enough
  for every screen; its particle counts scale with the quality level.
- **Quality setting** on the settings screen (07): `off` (stills only), `low` (ambience at
  half amplitude and half the particles, no video), `high` (default). Tuned for the desktop
  (1280 x 800 reference viewport, 06) and for one high-end Android device, checked when the
  first touch layout lands (U05); iOS is not a target.
- **Fallbacks**: under `prefers-reduced-motion` or `off`, a loop shows its poster, ambience
  and layers show the still; nothing informative sits in the motion. The still (the WebP
  already shipped) is painted first and the loop joins it with a `motion.normal` crossfade, so
  nothing pops; the poster is extracted from the encoded clip, not from the still, because
  every clip darkens the painting by two to three luma levels.

## Machine block

`tokens.yaml -> accessibility`, `tokens.yaml -> motion` (durations, easing, `living_stills`:
default kind, video screens, one-loop rule, size cap, quality setting, fallbacks, join).
