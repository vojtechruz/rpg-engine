# UI wireframes (low fidelity)

Seven screens for the MVP, desktop/tablet landscape at 1280 x 800. Layout and
information only, no visual styling yet. Dashed boxes are image placeholders,
`?` circles are clue hotspots, a faint `?` marks a glimpsed clue (the check
failed by a little: the party knows something is there but not what). Odds
before investigation checks are shown as bands, exact numbers only after the
roll; combat shows exact odds.

Interactive canvas with the same screens (links between screens work in Play
mode): https://claude.ai/artifact/A44FfN87aYwBFmtGgxkqPv

| File | Screen |
|---|---|
| `MainMenu.dc.html` | Main menu: continue, new campaign, load (autosave plus manual slots), settings (narrator audio, odds display, language) |
| `Main.dc.html` | Location and investigation: image with hotspots, selected clue with actions, party, exits, narrator line, log |
| `ActMap.dc.html` | Act map: locations as nodes, fast travel with time cost, schedule of timed events, clues found |
| `SkillCheck.dc.html` | Skill check modal, before and after the roll: character choice, modifier breakdown, degrees of success, consequences |
| `Combat.dc.html` | Turn-based combat: turn order, enemies as targets, actions with their check preview, combat log |
| `Character.dc.html` | Character sheet: attributes, skills with growth progress, conditions and traumas, perks, inventory |
| `ScenarioEnd.dc.html` | Scenario end: outcome, party changes, campaign branch choice |

The files are copies of the canvas artboards. They open in a browser as plain
HTML (the `support.js` reference is only used by the canvas editor).
