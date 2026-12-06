# Style block

The text between the markers is prepended to every generation prompt by
`framework/tools/generate.py --style-file docs/design-bible/universes/gaslight/style-block.md`.
Everything outside the markers is for humans. Derived from chapters 01 and 02; change it only
when they change.

| Date | Change |
| --- | --- |
| 2026-12-06 | period exploration (scratchpad only): a neutral "dark oil painting with glazes" block fixing only the medium was used to compare five candidate periods on the same street, portrait and kit; the author chose high Victorian gaslight c. 1888 from the pictures. The street and portrait of that period are candidates for `canon/style/` |
| 2026-12-06 | **draft hypothesis for calibration round 1**: the exploration block plus the period, the transparent-types sentence (the kit still life drifted to photorealism) and an `EXCEPTION for icons` sentence (letterpress ornaments). Status draft |

<!-- STYLE-START -->
Under the Gaslight illustration style: a dark oil painting with layered glazes on canvas, in the manner of a nineteenth-century nocturne. Deep transparent umber and lamp-black shadows built from thin luminous glazes over a warm brown ground, soft blended edges, a few small impasto highlights where light catches wet stone, glass and brass, the depth of old varnish, a fine canvas weave visible in the dark passages. No charcoal, no paper grain, no ink line, no photoreal rendering, no digital gloss, no airbrush, no vector, no lens effects. Moderately stylised (4 of 10): realistic proportions, specific period detail, medium detail density, nothing posed. Light: low-key, dusk or night in fog, chiaroscuro, one or two warm gas or oil lamp sources with soft round halos, cool green-grey fog fill, fast fall-off into near-black, almost no pure white; interiors lit by a single gas bracket, oil lamp or candle. Palette: lamp black #0E0C0B, raw umber #3A2A1E, soot brown #1A1512, fog green-grey #5E6B63, gaslight yellow #E2B45A, bone white #D8CFBD, oxblood #6E2A24, ether violet #8C7FB0; near-monochrome warm umber overall with the cool fog as the only large cold area, saturation never above 55% except the lamp flames and one small ether-violet accent reserved for what belongs to the occult. Materials: soot-black brick and stone, wet cobbles, black cast iron, brass rubbed bright by hands, dark oak, wool, jet, net veil, old glass. London around 1888: gas lamps, hansom cabs, Gothic Revival stone, telegraph wires; no electric light, no motor cars, no goggles or gears for their own sake. Objects and creatures on a transparent background are oil studies cut out from the canvas, in exactly the same medium as the portraits: matte varnish, glazed shadow, soft edges on the shadow side, a few impasto highlights, no photoreal rendering, no ray-traced metal, no wet gloss, no painted glow or halo around the subject. Sober and quiet: no monsters filling the frame, no tentacles, no glowing eyes, no gore, no lens flare, no lightning. EXCEPTION for icons: when the subject is an icon or icon sheet, draw it instead as a flat letterpress printer's ornament: one motif per icon, one closed solid bone-white #D8CFBD silhouette with at most two engraved cuts inside it, no secondary elements, no texture detail, hard edges against a fully transparent background with no glow, bloom, halo, vignette, wash, gradient or shading, at most two colours (bone white plus at most one small gaslight-yellow accent), readable at 16 px. Absolutely NO text, letters, numbers, legible clock faces, runes, sigils that read as writing, logos, watermarks or signatures anywhere in the image. Single subject unless stated otherwise.
<!-- STYLE-END -->

## Per-type exceptions (P11)

Declared inside the block: **icons** (letterpress printer's ornaments) and the
**transparent types** sentence (items and enemies as cut-out oil studies, added because the
period-exploration kit still life drifted to photorealism). No other exception; to be
confirmed by calibration round 1.

## Per asset type additions

Appended to the subject prompt by hand (or by a project skill) according to
`03-asset-types.md`; the phrasings used in the period exploration, to be confirmed by the
calibration winners:

- portrait: `Bust, three-quarter view, eye level, subject centred with generous margin, no hands. Plain flat soot-brown background #1A1512, no scene, no props.`
- item: `Single object centred, slight three-quarter top-down view, oil study cut out, no hands, no scene, no ground shadow, generous margin, fully transparent background: nothing painted outside the subject.` (run with `--background transparent`)
- location: `Wide establishing shot, horizon at one third, no characters unless stated` (size 1536x1024); every location prompt says where the lamp is and what is old beneath or behind the scene.
- enemy: `Full body, three-quarter view, facing left, readable silhouette, feet on the ground, generous margin, fully transparent background: nothing painted outside the subject.` (run with `--background transparent`)
- icon sheet: `Icon sheet of six icons in a 3 by 2 grid, equal cells, generous spacing, each icon alone in its cell; fully transparent background, no glow, no discs, no frames, nothing drawn outside the icon shapes.` (run with `--background transparent`, cut with Pillow and an alpha threshold)
- ui_mock: describe the engine zones in reading order and ask for `blank label bars where text would be`

Once `canon/style/` exists, always add `--ref docs/design-bible/universes/gaslight/canon/style/<type>.png`
for the matching type, plus the object's own canon image when it has one.
