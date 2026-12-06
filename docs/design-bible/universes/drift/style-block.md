# Style block

The text between the markers is prepended to every generation prompt by
`framework/tools/generate.py --style-file docs/design-bible/style-block.md`. Everything outside
the markers is for humans. Derived from chapters 01 and 02; change it only when they change.

| Date | Change |
| --- | --- |
| YYYY-MM-DD | first version after calibration round N |

<!-- STYLE-START -->
<game name> illustration style. <Rendering technique sentence: medium, line, shading, texture.>
<Stylization sentence: proportions, detail density.> <Light sentence: key light, time of day,
contrast, atmosphere.> Palette: <role: hex, role: hex, …>; saturation never above <n>% except
<exception>. <Materials sentence if relevant.> <Optional, see 10: EXCEPTION for <asset type>: when the
subject is <trigger>, draw it instead as <technique>, keeping <what it shares: palette, light
side>.> Absolutely NO text, letters, numbers, logos,
watermarks or signatures anywhere in the image. Single subject unless stated otherwise.
<!-- STYLE-END -->

## Per asset type additions

Appended to the subject prompt by hand (or by a project skill) according to
`03-asset-types.md`:

- portrait: `bust, three-quarter view, eye level, neutral <background token> background, generous margin`
- item: `single object centred, slight three-quarter top-down view, no hands, no scene, plain transparent background`
- location: `wide establishing shot, horizon at one third, no characters unless stated`
- enemy: `full body, three-quarter view, readable silhouette, plain transparent background`
- icon: `flat symbolic icon, bold silhouette, max three colours, centred, no background`
