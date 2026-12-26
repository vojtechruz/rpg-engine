# Style block

The text between the markers is prepended to every generation prompt by
`framework/tools/generate.py --style-file docs/design-bible/universes/drift/style-block.md`.
Everything outside the markers is for humans. Derived from chapters 01 and 02; change it only
when they change.

| Date | Change |
| --- | --- |
| 2026-12-06 | draft hypothesis for calibration round 1: matte industrial rendering, cool key light with amber emergency rim, flat placard icons as the one exception |
| 2026-12-06 | icon exception tightened after the author's review of the status sheet (smeared, overdrawn): one motif per icon, element limit, stroke or fill, no glow; reduced round 1b for the icon sheet only |
| 2026-12-06 | first version after calibration round 1: text unchanged, all six winners in `canon/style/` were generated with it; status calibrated. The block says "4 of 10" and the model renders a near-photoreal 3; the wording stays because it is what produced the canon (see 01) |

<!-- STYLE-START -->
Silent Orbit illustration style: clean matte digital rendering in the manner of an industrial-design visualisation and a space-agency equipment manual. Hard planar edges on machined and panelled forms, smooth controlled gradients on curved metal, one crisp thin edge highlight where light catches a machined corner, no outline, no visible brush strokes, no grain, no noise, no painterly texture. Moderately stylised (4 of 10): realistic proportions, simplified surface detail, functional clutter only (fasteners, straps, cable runs, blank label plates, plain hazard stripes), nothing ornamental. Light: one cool white key light from the upper left (a work lamp or helmet lamp), no fill so shadows fall to deep blue-black, one small amber emergency light as a rim from the right; interiors unheated with frost, condensation and dried coolant stains; glow only on instrument lights and tool tips, small and sharp; no lens flare, no bloom haze, no god rays, no sparks, no debris clouds, no motion blur. Palette: void blue-black #0A0E13, hull panel #121820, raised panel #1B232D, frost white #D9E1E8, steel #4F6273, hull grey #6E7B88, ice cyan #7FC7DC for instrument light, signal orange #E07A2F for emergency and hazard lights, dull teal #5FB89A for status lights; saturation never above 70% except instrument, emergency and tool-tip lights. Materials: painted alloy panels scuffed to bare metal at the edges, matte polymer, frosted and scratched glass, fabric and webbing straps, frost crystals on cold surfaces; everything used and maintained, nothing new, nothing decorative. Hard science fiction, still and sober: no monsters, no gore, no oversized weapons, no neon haze. EXCEPTION for icons: when the subject is an icon or icon sheet, draw it instead as a flat pictogram in the manner of a safety placard: one single motif per icon with no secondary elements, bold simplified silhouette, uniform stroke of even weight with square ends or a solid filled shape with at most one cut-out, at most three inner lines, frontal view, no perspective, no shading, no gradient, frost white #D9E1E8 with at most one accent in ice cyan #7FC7DC or signal orange #E07A2F; every edge hard and crisp, absolutely no glow, no bloom, no blur, no soft light, no halo around the strokes. Absolutely NO text, letters, numbers, logos, insignia, watermarks or signatures anywhere in the image. Single subject unless stated otherwise.
<!-- STYLE-END -->

## Per-type exceptions (P11)

One exception is declared inside the block: **icons** (`EXCEPTION for icons: … flat pictogram
in the manner of a safety placard: one single motif … solid filled shape … no glow …`),
confirmed by the status sheet winner of round 1b. Every
other type uses the block as written; there is no other exception.

## Per asset type additions

Appended to the subject prompt by hand (or by a project skill) according to
`03-asset-types.md`; these are the phrasings the round-1 winners used:

- portrait: `Bust, three-quarter view, eye level, subject centred with generous margin, no hands. Plain flat hull panel #121820 background.`
- item: `Single object centred, slight three-quarter top-down view, no hands, no scene, no ground shadow, generous margin, fully transparent background: no glow, no vignette, nothing painted outside the subject.` (run with `--background transparent`)
- location: `Wide establishing shot, horizon at one third, no characters unless stated.` (size 1536x1024)
- enemy: `Full body, front view, the figure facing the viewer and looking at us, readable silhouette, generous margin, fully transparent background: no glow, no vignette, nothing painted outside the subject.` (run with `--background transparent`)
- icon sheet: `Icon sheet of six icons in a 3 by 2 grid, equal cells, generous spacing, each icon alone in its cell, one single motif per icon and nothing else, solid filled silhouettes with at most one cut-out, every edge hard and crisp, no glow, no bloom, no blur, no halo; fully transparent background, no discs, no frames, nothing drawn outside the icon shapes.` (run with `--background transparent`, cut with Pillow and an alpha threshold)
- ui_mock: describe the engine zones in reading order and ask for `blank label bars where text would be`

Always add `--ref docs/design-bible/universes/drift/canon/style/<type>.png` for the matching
type, plus the object's own canon image when it has one. Weapons are described as compact
station sidearms with their tool-like details; a bare "pistol" prompt was refused once by the
safety system during round 1 (recorded in `canon/style/item.png.gen.json`).

## Nano Banana

Scenes and locations rendered with `framework/tools/generate_nb.py` take this block as
`--style-file` and, in addition, `light-block-nb.md` as `--light-file` and one finished scene
of an unrelated subject as `--mood-ref`; without them the picture comes out evenly lit and
grey. Items and icons are not made on Nano Banana (03, Produced 2026-12-26).
