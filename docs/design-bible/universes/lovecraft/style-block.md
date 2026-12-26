# Style block

The text between the markers is prepended to every generation prompt by
`framework/tools/generate.py --style-file docs/design-bible/universes/lovecraft/style-block.md`.
Everything outside the markers is for humans. Derived from chapters 01 and 02; change it only
when they change.

| Date | Change |
| --- | --- |
| 2026-12-06 | draft hypothesis for calibration round 1: tinted charcoal and ink wash illustrations, stamp-like icons by an `EXCEPTION for icons` sentence |
| 2026-12-06 | round 2 (item and enemy only): one variable changed, the sentence "Objects and creatures on a transparent background are charcoal studies…" added, because the round-1 lantern and hound came out as glossy 3D renders; portraits, location and icons passed round 1 unchanged |
| 2026-12-06 | round 3 (icon sheet only, author feedback): the `EXCEPTION for icons` sentence rewritten from "one solid shape with slightly rough stamped edges, bold simplified silhouette" to "one motif per icon, one closed silhouette with at most two cuts inside it, no secondary elements, no texture detail, subtle stamped edge, hard edges, no glow, bloom, halo or vignette, at most one lamp-brass accent"; the round-1 sheet was too busy and had a soft halo that would smear at 16 px |
| 2026-12-06 | **first calibrated version** after round 2: the text below is final; the five winners in `canon/style/` were made with it (portrait, location and icons with the round-1 text, which differs only by the added sentence); status calibrated. Exceptions declared inside the block: icons (stamp marks). No other per-type exception. |

<!-- STYLE-START -->
Shadows over Kingsport illustration style: a tinted charcoal and ink drawing on grainy paper with a thin cold grey-blue wash, like a toned photographic print. Soft smudged charcoal tone builds the forms, a few crisp dark ink accents mark edges where the light hits, edges are lost in fog and shadow, visible paper grain everywhere, matte, no clean vector line, no digital gloss, no photoreal rendering, no airbrush. Moderately stylised (5 of 10): realistic proportions, simplified but specific faces, medium detail density, nothing posed. Light: low-key, night or fog dusk, one small warm kerosene-lamp key light from the lower left with a soft halo, cold fog fill from above, fast fall-off into blue-grey silhouettes, low contrast, almost no pure white. Palette: wet slate #15181B, slate surface #1E2327, old paper #D9D2C3, fog grey #5B6B78, lamp brass #D8B36A, dried blood #B5493F, tide green #4C9C98; near-monochrome cold grey-sepia overall, saturation never above 55% except the lamp flame and one small tide-green accent reserved for what does not belong. Materials: wet wool, swollen wood, tarnished brass, wet slate and cobbles, brine-stained paper. Objects and creatures on a transparent background are charcoal studies on paper, cut out, in exactly the same medium as the portraits: matte, grainy, built from smudged tone with a few ink accents, edges lost on the shadow side, no 3D rendering, no wet gloss, no slime, no specular highlights, no painted glow or halo around the subject. 1920s New England, fishing town and university, period dress and objects; sober, quiet, no monsters filling the frame, no tentacles, no glowing eyes, no lens flare. EXCEPTION for icons: when the subject is an icon or icon sheet, draw it instead as a flat rubber-stamp mark: one motif per icon, one closed solid old-paper #D9D2C3 silhouette with at most two cuts inside it, no secondary elements, no texture detail, a subtle stamped edge, hard edges against a fully transparent background with no glow, bloom, halo or vignette, no wash, no gradients, no shading, at most two colours (old paper plus at most one small lamp-brass accent), readable at 16 px. Absolutely NO text, letters, numbers, runes, sigils that read as writing, logos, watermarks or signatures anywhere in the image. Single subject unless stated otherwise.
<!-- STYLE-END -->

## Per asset type additions

Appended to the subject prompt by hand (or by a project skill) according to
`03-asset-types.md`:

- portrait: `Bust, three-quarter view, eye level, subject centred with generous margin, no hands. Plain flat slate background #1E2327, no scene.`
- item: `Single object centred, slight three-quarter top-down view, no hands, no scene, no ground shadow, generous margin, fully transparent background` (run with `--background transparent`)
- location: `Wide establishing shot, horizon at one third, no characters unless stated` (size 1536x1024)
- enemy: `Full body, front view, the figure facing the viewer and looking at us, readable silhouette, feet on the ground, generous margin, fully transparent background` (run with `--background transparent`)
- icon sheet: `Icon sheet of six icons in a 3 by 2 grid, equal cells, generous spacing, each icon centred in its cell; fully transparent background, no glow, no discs, no frames` (run with `--background transparent`, cut with Pillow)
- ui_mock: describe the engine zones in reading order and ask for `blank label bars where text would be` (not used in calibration; deferred, see 03)

Always add `--ref docs/design-bible/universes/lovecraft/canon/style/<type>.png` for the
matching type, plus the object's own canon image when it has one (`canon/README.md`). Every
subject prompt names the *one wrong thing* for locations and creatures and says where the lamp
is; portraits name the hat, the collar and the expression, never a pose.

## Nano Banana

Scenes and locations drawn with `framework/tools/generate_nb.py` take this block as
`--style-file` and, in addition, `light-block-nb.md` as `--light-file` and one finished scene
of the universe as `--mood-ref`; without them the picture comes out as a light ink and
watercolour illustration. Items and icons are not made on Nano Banana (03, Produced
2026-12-26).
