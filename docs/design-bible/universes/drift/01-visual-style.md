# 01 Visual style

Written **after** calibration (`framework/process/calibration.md`): describe the samples you
picked, do not invent a style on paper.

## Decide

- **Stylization level** on a 1–10 scale (1 photoreal, 10 abstract/graphic), with one sentence
  on what that means here (proportions, detail density, simplification of forms).
- **Rendering technique**: medium feel (painterly, ink and wash, flat vector, cel shaded…),
  line (none / thin / variable weight, colour of line), shading model (flat, two-tone, soft,
  textured), edge treatment (hard, soft, lost edges), surface texture (none, canvas, grain).
- **Light**: default key light direction, typical time of day, contrast range, use of fog and
  atmosphere, how magic or special effects glow.
- **Materials library**: how each recurring material reads (metal, wood, cloth, leather,
  stone, water, ice, fire, flesh, bone, glass, magic). One sentence and, once calibrated, one
  canon crop each.
- **Characters**: head-to-body ratio, face treatment (realistic / simplified / hidden), eyes,
  silhouette rules, how equipment shows on the body, age and body diversity.
- **Creatures and enemies**: how much they share with characters, readability at icon size,
  threat signalling (silhouette, colour, size).
- **Environments**: camera default (eye level, slightly elevated, isometric…), depth cues,
  how much clutter, how a location reads as a *type* (dungeon, deck, town) at a glance.
- **Family resemblance test**: given two images from this game next to one from another game,
  what makes these two obviously the same game? Write the answer down; it becomes the
  acceptance check.

## Prose

Written from the six winners of calibration round 1 (2026-12-06), all in
[`canon/style/`](canon/README.md). The hypothesis went in as one style block and the block came
out unchanged: every winner was generated with it, so the text between the markers in
`style-block.md` is the calibrated text. One number moved: the block asks for "moderately
stylised (4 of 10)" and the model answers with a near-photoreal matte render; the chapter and
`tokens.yaml` record what won (3), the block keeps the wording that produced it.

### Stylization level

**3 of 10.** Realistic proportions, realistic faces, realistic materials; what is simplified is
the *amount*: surfaces carry only functional detail (fasteners, seams, straps, blank plates,
hazard stripes), there is no greebling for its own sake, and every form is a readable volume
with a hard edge. Nothing is abstracted, nothing is exaggerated.
Example: [portrait](canon/style/portrait.png), [item](canon/style/item.png).

### Rendering technique

Clean **matte render** in the manner of an industrial-design visualisation: hard planar edges
on machined and panelled forms, smooth controlled gradients on curved metal, one crisp thin
edge highlight where light catches a machined corner. **No outline**, no visible brush, no
grain, no noise, no painterly texture; edges are hard everywhere except where they fall into
blue-black shadow and are lost. Icons are the one exception (flat monoline placards, see 04 and
the `EXCEPTION for icons` sentence in the style block).
Example: [item](canon/style/item.png) for the alloy slide and the textured polymer grip.

### Light and atmosphere

Low-key. **One cool white key light from the upper left** (a work lamp or a helmet lamp), **no
fill**, so the shadow side falls to the void blue-black of `color.base.background`. **One small
amber emergency light as a rim from the right** (`accent`), never large, never warm enough to
comfort. Interiors are unheated: frost on edges, condensation on cold metal, dried coolant
stains, breath visible. Glow exists only on instrument lights and tool tips, small and sharp
(the status strip, a panel lamp, the welding tip). No lens flare, no bloom haze, no god rays,
no sparks, no debris clouds, no motion blur. Default time is "the station is dark"; there is no
daylight anywhere in the universe.
Example: [portrait](canon/style/portrait.png) (key on the face, amber rim on the right shoulder
and neck ring), [location](canon/style/location.png) (ceiling lamp, amber strip, red lock light).

### Materials library

- **Painted alloy**: pale grey panels, scuffed to bare metal at the edges and around
  fasteners; the main surface of the station and of the drone. Example: the drone body, the
  airlock walls.
- **Bare alloy**: dull, machined, cool grey (`hull grey`), one edge highlight per corner,
  never mirror polished. Example: the pistol slide, the neck ring.
- **Matte polymer**: dark grey, slightly textured, no highlight beyond a soft sheen. Example:
  the pistol grip and frame, the toolkit case.
- **Fabric and webbing**: grey-white suit fabric with wear at the folds, dark straps with
  alloy buckles. Example: the suit on Ines Kowal.
- **Frosted and scratched glass**: visors and viewports, scratched, catching the key light as a
  single soft band. Example: the locker suits' visors, the door viewport.
- **Frost**: white crystalline rime on cold edges and in corners, fine sparkle in the key light.
  Example: the airlock floor and hatch rim.
- **Coolant stain**: dark, dried, matte; the one organic-looking shape in a room. Example: the
  trail on the grating.
- **Grating and deck**: dark steel, repetitive, catching the light in rows. Example: the
  airlock floor.
- **Hazard paint**: plain orange diagonal stripes, worn, never a readable sign. Example: the
  drone's corners.
- **Lights**: ice cyan (`primary`) for status strips and screens that still run, amber
  (`accent`) for emergency lamps, red for lock panels and warnings, orange for a working tool
  tip. These are the only saturated colours in any image.
- Wood, leather, stone, water, fire, bone, magic: **n/a**, the universe has none.

### Characters

Realistic head-to-body ratio (about 1:7.5). Faces are realistic and weathered, calm,
specific, never heroic; age and fatigue show; eyes natural, no shine added. **Helmet off** in
portraits so the face reads at 96 px; the grey neck ring and chest plate are the silhouette
every crew portrait shares, which is what makes a party card row read as one crew at 48 px.
The suit is the same white-and-grey vac-suit for everyone (a crew is issued, not dressed);
identity comes from the face, hair, scars and the wear on the suit, not from colour. Equipment
shows as it would be worn: a tool clipped to a strap, a sidearm holstered at the thigh,
nothing oversized. Diversity: the party is whoever the player builds from the three
archetypes, so ages, builds and skin tones vary; the light keeps them in one room.
Example: [portrait](canon/style/portrait.png).

### Creatures and enemies

There are no creatures. Enemies are **machines and people**. Machines (the maintenance drone)
share the station's materials and the characters' light; they have no face, and threat is
signalled by **an extended tool with a lit tip** and by the hazard stripes, never by spikes,
eyes or size. People (the scavenger) wear a patched suit with the **visor down**, which is the
one rule that separates them from the crew at a glance. Readability at 64 px: one clear
silhouette (a box with one arm out; a humanoid with a sidearm held low), facing the viewer, nothing
behind it.
Example: [enemy](canon/style/enemy.png).

### Environments

Camera at eye level, moderately wide, looking down the room's axis so a hatch or door sits in
the middle ground; depth by three value planes (dark foreground crates, lit middle ground,
the far hatch or wall) and by frost catching the light. Clutter is functional and flat
against the walls (pipes, cable runs, lockers, crates). A location reads as a type by one
dominant element:

- **pressurised module** (airlock, command deck): pale panelled walls, lockers or a ring of dead
  screens, one working lamp;
- **outer ring** (docking ring): frost everywhere, a viewport, clamps and the docked ship's
  hatch;
- **zero-g machinery hall** (reactor section): a long dark hall lit by the reactor's dull glow,
  cables and tools floating, drones along the ceiling;
- **command deck**: a round room, consoles in a ring, screens dark except one dull glow (no
  readable text, ever).

Clue hotspots sit on real objects, so the composition places the scenario's clue objects
roughly where the YAML puts them (the airlock: lockers at the left, door panel at the right).
3:2 panels; no characters unless the scene says so.
Example: [location](canon/style/location.png).

### Family resemblance test

**Two Silent Orbit images next to one from another game are recognised by: a matte,
near-photoreal render with hard machined edges and no brush or grain; one cool white key
light from the upper left against blue-black shadow, with a single small amber light somewhere
in the frame; pale scuffed alloy, dark polymer and grey webbing under frost; and nothing that
poses: the threat is a lit tool tip, not a face.** Icons pass the same test by sharing the
palette (frost-white stroke, cyan or orange accent) and the placard plainness. This sentence is
the acceptance check in the engine's 10.

## Machine block

`style-block.md` carries the prompt text derived from this chapter. `tokens.yaml` →
`visual_style` holds the scalar values (stylization level, line, shading, light direction).
