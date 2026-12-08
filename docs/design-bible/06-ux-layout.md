# 06 UX layout

The skeleton every screen hangs on. Decide it once; a screen that needs something else is a
propagation candidate or a documented exception.

## Decide

- **Screen skeleton**: the fixed zones and their order (example: status bar top, main window,
  page-specific bar bottom, command buttons in a right rail). For each zone: what belongs
  there, what never does, fixed or scrolling, min/max size.
- **Screen types**: list the screens the game has (main view, inventory, character, map,
  combat, dialogue, settings, menus…) and which skeleton variant each uses.
- **Navigation model**: how the player moves between screens (tabs, stack with back, modal
  overlays, hub and spokes), what "back" and "escape" do on every screen type, where the
  current location is shown.
- **Modality**: what may be modal (blocks the rest) and what is a non-blocking panel.
- **Responsiveness**: breakpoints; for each, what collapses, hides, stacks or moves (rails
  become drawers? side-by-side becomes tabs?). Minimum supported viewport and what happens
  below it.
- **Density**: comfortable vs compact, and whether the player can choose.
- **Persistence**: what layout state survives (open panels, scroll positions, column widths).

## Prose

Source: the current app (`apps/game/src/app/shell`, `screens`) and the wireframes in
`docs/wireframes/`. The layout is engine-wide; universes may not move zones.

### Screen skeleton (in play)

```
+---------------------------------------------------------------------------------+
| topbar: scenario . act | act goals (met = struck through) | clock + deadline bar | nav |
+---------------------------------------------------------------------------------+
| narrator_bar (only while a line is spoken: text twin + Stop)                    |
| error_bar (only while an engine error waits to be dismissed)                    |
+------------------------------------------------+--------------------------------+
| main_col (66 %)                                | side_col                       |
| image or cards; description panel + exits      | focus panel (pending dialogue  |
|                                                | or event) or the selected clue;|
|                                                | the log                        |
+------------------------------------------------+--------------------------------+
```

| Zone | Contents | Never | Size |
| --- | --- | --- | --- |
| `topbar` | scenario and act names, act goals with progress, game clock with minutes to the deadline and a bar, navigation (Location, Map, Party, Narrator toggle, Glossary, Settings, Menu) | actions that change game state | 56 px, fixed, never scrolls |
| `narrator_bar` | the spoken line as text, Stop | anything else | one line, appears and disappears |
| `error_bar` | the engine error and Dismiss | | one line |
| `main_col` | the thing the screen is about: location image with hotspots, map image with nodes, party cards, enemy cards and the actor's actions | the log | 66 % of width, scrolls with the page |
| `side_col` | what needs a decision now: the pending dialogue or event (focus panel), else the selected clue with its options, then the log | images | the rest, scrolls with the page |

### Screens and variants

| Screen | Route | Variant |
| --- | --- | --- |
| World picker | `/` | a centred column: a heading built like the title panel (the game's name as the wordmark in the display face and primary colour, a plain rule (the step's name, "Choose a world", was dropped: the cards say it), the hint as the italic tagline; centred, at most 640 px), one card per universe (its title painting, name, description, campaign count, "last played" in words), Back to the game while one runs, Settings; universe-neutral: the engine's dark neutral palette (`html[data-neutral]`, 05), never a universe skin, since it offers every universe and each card carries its own painting (changed 2026-12-07 from "the skin of the universe loaded last", which showed only after returning from a universe and so looked random); behind it one painting from the game's own pool (`content/game.yaml -> scenes.picker`, a `scene` without the quiet third: the cards sit in the middle under a dark scrim), drawn once per opening; Settings as a 44 px gear button fixed top right with its name as label and tooltip (the screen corners of 07 "Back and Escape"); no topbar |
| Title | `/u/:universe` | `scene-screen` as a stage (2026-12-07, was a panel of stacked big buttons); the universe's name stands only here and on the world picker, where it tells the worlds apart (2026-12-08: the steps, Creation, the Glossary and Settings no longer repeat it): one of the universe's title paintings full-bleed, no panel; centred along the bottom over a scrim that darkens only the lower part, the universe's name as the wordmark in the display face and primary colour, a rule with the campaign's name, the description as the tagline (all with the world picker's dark halo), then a row of cover cards, each with a picture the content already has: Continue (this universe's autosave, the cover of the campaign it plays, outlined as the lead; the only card with a campaign's cover, so two cards never show the same picture), New campaign (the universe's own "setting out" picture, `universe.yaml -> scenes.newCampaign`; the lead when there is no autosave), Back to the game (the location the party stands in, else the cover of the campaign it plays; it reloads the game's scenario when the menu loaded another one), Saved games (the universe's own "archive" picture, `scenes.saves`); without those two a title painting stands in (2026-12-07: the fan of save thumbnails was dropped, a card that is not one picture broke the row); Change world is the back arrow top left and Settings the gear top right (07 "Back and Escape", 2026-12-07). New campaign swaps the menu for the campaign cards, then the party pick (archetype cards, each picked one carries its order in a primary badge, the first is the lead character and is tagged on its portrait so the cards keep one height; a click drops a picked card, the next one in line becomes the lead, or adds an unpicked one at the end while the party has room; dropping the last one leaves the pick empty and Continue disabled; another universe keeps the picked archetypes it has, else picks its first two; the rules are `session/party-pick.ts` with tests; Continue goes to Creation); Saved games for the save cards with export and import; each step stands on the same stage as the menu (2026-12-08, was a panel over the right third): no eyebrow (the party pick has the chosen campaign's name), the step's name as a smaller wordmark, its hint as the tagline, the row of cover cards, the step's buttons centred under it; the back arrow steps back one step. Cover cards (2026-12-07, `.cover-card`): the one card of every screen outside play (the world picker, the title menu, the campaigns, the party pick, the saves; in play the smaller `.card` stays): a 3:2 picture on top (square for an archetype portrait, the head kept in the crop), the name in the display face, the text under it, optional actions; selected and lead cards get the primary frame, drawn above the picture so it is even all round (2026-12-08, an inset shadow hid under the picture and doubled under the text); the rows are a game menu (2026-12-08): the lead card (else the selected one, else the first) takes the focus when the row appears, the arrows and Home/End move it, the frame follows it, Enter or Space confirms; in the party pick Space picks or drops the archetype and Enter continues; a campaign card shows `campaign.yaml -> cover` (relative to the campaign folder; a `location` painting at 1536 x 1024 shipped as WebP q85, all three campaigns have one since 2026-12-07, the loader warns about a missing file), else one of the universe's title paintings other than the one behind the panel, then the name, the summary and the scenario count; a save card shows the location it was saved in (`SaveRecord.thumb`, written at save time; older saves get a title painting of their universe), the clock, the party, the clues and Load, Save here, Delete; an empty slot is a dashed card. A universe without scenes gets the stage and the panels on its background colour |
| Character creation | `/create` | one column of member panels (archetype, name, attributes, skills, kit cards), start buttons at the top; no topbar |
| Location (hub) | `/play` | full skeleton |
| Map | `/play/map` | full skeleton; `main_col` is the map image with nodes, `side_col` the place description and timed events |
| Party | `/play/party` | full skeleton; `main_col` holds one card per member with resources, conditions, skills and inventory; no side column |
| Combat | replaces the hub while in combat | full skeleton; `main_col`: turn order, enemy cards, actor actions; `side_col`: party status and the fight log |
| Ending | replaces the hub when the scenario ends | centred column: outcome, title, text, next step |
| Settings | `/settings` | `scene-screen` with the wide panel on one of the loaded universe's settings paintings (its title pool when it has none): a heading, Back to the game, Back to the menu, Reset, then the field groups Language, Narrator, Saves; reachable from the title, the world picker and the topbar; opened from the world picker (`?from=worlds`) it is universe-neutral like the picker (neutral palette, the picker painting, no universe name or narrator, Change world instead of Back to the menu; changed 2026-12-07, it used to wear the universe loaded last) |
| Glossary | `/glossary` | one centred reading column (820 px): eyebrow with the universe, the title, Back to the game, Back to the menu, a search field, a sticky section nav, then the sections Attributes, Skills (grouped), Conditions, Perks, Items; an entry is a surface card with icon, name, a muted meta line and the description with glossary links; `?topic=kind:id` highlights the entry with the primary border; no enemies, no clue items (07) |

### Navigation model

Hub and spokes inside a scenario: Location is the hub; Map and Party are tabs in the topbar
and return to the hub with the same tab row; Combat and Ending take the hub's place when the
engine enters those states and return to it when they end. The world picker, the title,
Creation and Settings are outside play: World picker -> Title -> Creation -> Location is a
straight line, and every "Back to the menu" goes through `/menu`, which redirects to the title
of the universe loaded last in this browser (the world picker when none). The painting a
scene screen shows is drawn once per universe and screen when the page opens and kept while
it lives, so moving between the picker, the title and the settings does not reshuffle it.
The current place is always in the hub's description panel and on the map.

Back and Escape: Escape clears the selected clue or target, otherwise does nothing in play;
leaving a scenario is an explicit Menu action. Browser back follows the router between the
routes above; a full page reload drops the in-memory session, and the menu's Continue
restores the autosave, so no state is lost.

### Modality

Nothing is modal in v1. A pending dialogue or event takes the focus panel and disables the
exits and clues until resolved; combat takes the whole main area. Confirmations (07) are the
only dialogs, limited to one at a time.

### Responsiveness

| Breakpoint | Width | Layout |
| --- | --- | --- |
| minimum | 1024 | the two columns at 66/34, topbar in one row, clock column 260 px |
| regular | 1280 | the reference frame |
| wide | 1600 and up | `main_col` capped at 1100 px, the rest goes to the log |

Below 1024 px the page scrolls horizontally. Stacking the columns and a drawer for the log
are **deferred** (trigger: the first tablet or phone session the author wants to support).

### Density and persistence

One comfortable density, no setting. Persisted outside the save: interface and content
language, narrator settings, odds display preference (all in `SettingsService`). Not
persisted: selected clue or target, scroll positions.

## Machine block

`tokens.yaml -> layout` (zones, breakpoints, min viewport).
