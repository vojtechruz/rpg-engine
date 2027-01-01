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
| topbar: place . scenario . act | act goals | clock + deadline bar | corner icons |
+---------------------------------------------------------------------------------+
| narrator_bar (only while a line is spoken: text twin + Stop)                    |
| error_bar (only while an engine error waits to be dismissed)                    |
+------------------------------------------------+--------------------------------+
| play_main (2/3)                                | play_side (1/3, min 21 rem)    |
| the painting whole in 3:2, clue marks only;    | description; focus panel       |
| the exits in a row under it                    | (dialogue, event) or the       |
|                                                | selected clue, options 1-9;    |
|                                                | what just happened; the log    |
+------------------------------------------------+--------------------------------+
| party_strip: a medallion per member (portrait in resource rings, name, conditions) | key hints |
+---------------------------------------------------------------------------------+
```

The skeleton is variant B of the 2026-12-09 wireframes ("7B", "8B" in the wireframe canvas):
panels stand beside the painting, never on it. Variant A (the painting as the whole stage,
translucent panels over it, the log as one line) was drawn and not taken: clue marks lie
anywhere on a painting, the paintings are 3:2 and the log with its rolls is worth the room.
The page never scrolls (the shell is a grid of the window's height); the stage scrolls by
itself when a sheet or a small window needs it. Before 2026-12-09 the topbar held seven text
buttons, the picture was a 440 px frame in a 66 % column and the party had its own screen only.

| Zone | Contents | Never | Size |
| --- | --- | --- | --- |
| `topbar` | the place's name over scenario and act, act goals with progress (the n/m counter only on a goal that takes more than one step; a met goal is struck through), game clock with minutes to the deadline and a bar, the corner icons: Map (M), Character sheets (D), Glossary (G), Narrator toggle (N), Settings, Menu (Esc); Map and sheets are toggles (the pressed one leads back to the location) and wait during a fight or an ending | actions that change game state | 56 px or more, fixed, never scrolls |
| `narrator_bar` | the spoken line as text, Stop | anything else | one line, appears and disappears |
| `error_bar` | the engine error and Dismiss | | one line |
| `play_main` | the thing the screen is about: the location painting whole in 3:2 (as large as the column allows, container units) with the clue marks and the exits in a row under it, each exit a place (2026-12-11, was a text button in a pane): a card with the painting of where it leads, small (7 rem wide, cover-fitted), beside the exit's name, its cost in minutes and, when locked, why; a place the party has not been to and a locked one are shown without colour, a visited one in colour, and the pointer or the focus brings the colour in; the name and the cost carry the meaning, the colour only adds to it; on the table (05) each card is its own pane of glass; a selected clue is a photograph and a note (2026-12-11, was a headed card): the print is a square crop of the location painting, magnified 3.2 times around the clue's mark (no new image per clue), in a paper border and two degrees askew; beside it the clue's name and what it says on a slip of the world's paper (`controls.log`: notebook, ledger, terminal readout), the numbered options under them on the glass; the clues of the place already resolved are kept under it as small pictures ("Found here"), framed and fastened as the universe says (`controls.clue`, 05), each with its name as tooltip and accessible name; the log names a clue by its label, not its id; a check in "What just happened" is an event (2026-12-12, was a finished card at once): under the roller and the skill the d100 is a scale with the part that succeeds tinted, a needle swings over it for 0.7 s in shrinking swings and rests on the roll, the number beside it follows; the degree, the card's colour rule, the "rolled N against M" line and the outcome text appear only when the needle rests; a roll plays once, coming back to the screen shows it at rest; the other lines of the result, the new lines of the story log and the narrator wait for the needle too (a newer action, a load or a quit drops what was held); combat rolls are not animated and nothing waits there; in combat the turn order and the enemy cards on the dimmed painting of the place | panels over the painting, the log | 2/3 of the width |
| `play_side` | the location's description; what needs a decision now: the pending dialogue or event (focus panel), else the selected clue, each option numbered; what just happened; the log (scrolls inside itself); in combat the acting character's numbered actions and the fight log | images | the rest, at least 21 rem, scrolls by itself |
| `party_strip` | a medallion per party member (2026-12-11, was a card with bars): the round portrait inside one ring per resource, the first resource outermost, three at most; a ring empties clockwise from the top as the resource falls and takes the low and critical colours of its bar (02); beside it the name in tracked capitals and the conditions as tags (with tooltips), down; the numbers are in the medallion's tooltip and its accessible name ("Health 7/12 · Sanity 8/10"), and on the character sheet; the acting member ringed in the accent in a fight; a medallion opens the character sheets; the key hints on the right | actions | one row along the bottom, always there in play |

### Screens and variants

| Screen | Route | Variant |
| --- | --- | --- |
| World picker | `/` | a centred column: a heading built like the title panel (the game's name as the wordmark in the display face and primary colour, a plain rule (the step's name, "Choose a world", was dropped: the cards say it), the hint as the italic tagline; centred, at most 640 px), one card per universe (its title painting, name, description, campaign count, "last played" in words), Back to the game while one runs, Settings; universe-neutral: the engine's dark neutral palette (`html[data-neutral]`, 05), never a universe skin, since it offers every universe and each card carries its own painting (changed 2026-12-07 from "the skin of the universe loaded last", which showed only after returning from a universe and so looked random); behind it one painting from the game's own pool (`content/game.yaml -> scenes.picker`, a `scene` without the quiet third: the cards sit in the middle under a dark scrim), drawn once per opening; Settings as a 44 px gear button fixed top right with its name as label and tooltip (the screen corners of 07 "Back and Escape"); no topbar |
| Title | `/u/:universe` | `scene-screen` as a stage (2026-12-07, was a panel of stacked big buttons); the universe's name stands only here and on the world picker, where it tells the worlds apart (2026-12-08: the steps, Creation, the Glossary and Settings no longer repeat it): one of the universe's title paintings full-bleed, no panel; centred along the bottom over a scrim that darkens only the lower part, the universe's name as the wordmark in the display face and primary colour, a rule with the campaign's name, the description as the tagline (all with the world picker's dark halo), then a row of cover cards, each with a picture the content already has: Continue (this universe's autosave, the cover of the campaign it plays, outlined as the lead; the only card with a campaign's cover, so two cards never show the same picture), New campaign (the universe's own "setting out" picture, `universe.yaml -> scenes.newCampaign`; the lead when there is no autosave), Back to the game (the location the party stands in, else the cover of the campaign it plays; it reloads the game's scenario when the menu loaded another one), Saved games (the universe's own "archive" picture, `scenes.saves`); without those two a title painting stands in (2026-12-07: the fan of save thumbnails was dropped, a card that is not one picture broke the row); Change world is the back arrow top left and Settings the gear top right (07 "Back and Escape", 2026-12-07). New campaign swaps the menu for the campaign cards; a campaign card leads straight to Character creation, where its party is put together (2026-12-09: the title's own party-pick step of archetype cards is gone, see the Character creation row); Saved games for the save cards with export and import; each step stands on the same stage as the menu (2026-12-08, was a panel over the right third): no eyebrow, the step's name as a smaller wordmark, its hint as the tagline, the row of cover cards, the step's buttons centred under it; the back arrow steps back one step. Cover cards (2026-12-07, `.cover-card`): the one card of every screen outside play (the world picker, the title menu, the campaigns, the saves; in play the smaller `.card` stays): a 3:2 picture on top (square for an archetype portrait, the head kept in the crop), the name in the display face, the text under it, optional actions; selected and lead cards get the primary frame, drawn above the picture so it is even all round (2026-12-08, an inset shadow hid under the picture and doubled under the text); the rows are a game menu (2026-12-08): the lead card (else the selected one, else the first) takes the focus when the row appears, the arrows and Home/End move it, the frame follows it, Enter or Space confirms; a campaign card shows `campaign.yaml -> cover` (relative to the campaign folder; a `location` painting at 1536 x 1024 shipped as WebP q85, all three campaigns have one since 2026-12-07, the loader warns about a missing file), else one of the universe's title paintings other than the one behind the panel, then the name, the summary and the scenario count; a save card shows the location it was saved in (`SaveRecord.thumb`, written at save time; older saves get a title painting of their universe), the clock, the party, the clues and Load, Save here, Delete; an empty slot is a dashed card. A universe without scenes gets the stage and the panels on its background colour |
| Character creation | `/create` | the party of a new campaign, put together member by member (2026-12-09; before, the title had a party-pick step of archetype cards and creation only changed the picked ones): the window's height with no page scroll, the title painting dimmed behind; a head with the screen's name, the campaign and the party's size, and the step tabs (Origin, Who, Attributes, Skills, Kit, each with its digit); along the bottom the party as slots: a strip card per member (the shown one framed, a problem in the error colour, else points left or "ready"), a dashed "Add a character" card while there is room, the key hints and Begin (says what is missing while it is off); the stage shows one slot: on the left the member (portrait, name, description, perks, what is still to spend, kit, load, problems; Reset, Make the main character, Remove), on the right the step. Origin is the archetype cards (portrait, description, three best skills): a pick makes a complete character, the later steps only change it; one already in the party is off; "Recommended party" fills the free slots. A free slot shows a placeholder and only Origin. What may be done comes from `campaign.party` (content model): a member the campaign names is tagged "given" and is read-only; in mode `archetypes` every member is read-only; a `fixed` party has no Origin step and no adding, so the screen is its introduction with Begin. The custom character (2026-12-09, wireframes 9A-9C and 10B; kit sets, 10A, were not taken): when the universe has a template and the party is open, Origin ends with a dashed card for it (its picture is the template's `image`, an empty place in the universe's portrait style: an unfinished portrait with no face, an unoccupied suit; a line icon only when the content has none), and a party may hold more than one; its steps are Origin, Looks (name and a grid of portraits, one worn by another member is off; a custom character arrives already named from the universe's lists, a name from the lists follows a portrait of the other group and a typed one never changes; the dice button beside the name field draws another name that fits the portrait and is not in the party, for an archetype too, whose name otherwise stays the archetype's), Attributes, Skills, Perk (cards, pick as many as the template says; with one pick another card replaces it) and Kit as a shop: a tile per item the content marks `buyableAtStart` (icon, name with tooltip, weight, price, − and +), in groups Weapons, Armour, Gear, Consumables (2026-12-17) and cheapest first within one, a bought one framed, one that cannot be bought dimmed with the reason ("one is enough", "$ 3 short"), money left and load in the step's head, and a line saying whether the rest is kept (the universe has money) or not; above the shop, for every member (an archetype's kit cards too), the Kit step opens with what the member starts with as drd-game's inventory (2026-12-17): the three slot tiles (worn, or dashed with the slot's name) and the pack as tiles with counts; a bought item goes into its free slot by itself, a click on a weapon or armour in the pack wears it and what held the slot goes to the pack, the × on a worn tile returns it to the shop; the item under the pointer (shop row, tile or kit card) puts its `scene` on the stage like an attribute's; the showcase adds Perk and Money to what is still open, and Begin waits for a portrait and the perk, and (2026-12-26) until the custom character's Kit step has been opened once: it arrives with its money unspent, so the shop must be seen even when nothing is bought; until then the showcase's Equipment line reads "not seen yet", the strip card "look through the equipment" and Begin "look through the equipment first". An archetype is complete as picked and needs no visit. Begin also waits (2026-12-26) while any member whose numbers may change has an attribute or skill point that still fits a row ("spend all the points first"): points left at Begin are lost; points no row can take (every row at its limit, less than a step left) hold nothing up. The showcase is a stage (2026-12-09): on Attributes and Skills the row last pointed at or tabbed into is marked, and when its attribute or skill has a `scene` (03 `ability_scene`) that picture takes the portrait's place, the portrait shrinks to a medallion in its lower left corner and the ability's name, value, description and related skills (or base attribute) replace the archetype's description; a row without a scene and every other step leave the portrait; rows of a member whose numbers cannot be changed take focus from Tab themselves. The same pictures work in play (2026-12-09): the character sheet lists the attributes above the skills, and both kinds of row put their scene in the portrait's place the same way, a check's result in "What just happened" carries the skill's scene as a thumbnail and a `check` clue shows it beside its text before the roll, and the tooltip of an attribute or a skill shows it as a 16:9 strip under the head, except on the rows of the character sheet, where the stage already shows it large (the topic's `scene: false`). The rows of character creation have no tooltip at all: the showcase under the stage already gives the name, the description and what the ability is the base for; no topbar Faces of an archetype (2026-12-13): an archetype with `looks` offers its portraits in the Who step in the same grid the custom character picks from; the name and description on the showcase follow the face (Bojovník / Bojovnice), a drawn name that no longer fits is drawn again, the numbers stay; a member the campaign fixed has no choice. On its Origin card the archetype's other face is a round medallion over the lower right corner of the portrait (about half its width, cropped to the head), with no second name on the card: the two faces say the archetype is a role, the choice itself stays in Who; the card's portrait is 7 rem so the medallion reads (mock `mocks/ui-game-screen/mock-origin-medallions.jpg`). On Attributes and Skills a value moved from what the archetype gives is bold in the positive colour when raised and in the negative colour when lowered, with the difference written beside the stepper ("+5", "−10"), so the colour is never the only sign (2026-12-13, was one primary colour for any change). A stepper button that cannot be pressed (the limit, no points left) loses its box and fades to a faint sign in its place, the live one has a bright box and bold sign; the place is kept so the row does not jump. Backgrounds (2026-12-25): where the universe's template lists backgrounds, a built character (the custom one, and an archetype that is a filled-in sheet of it) has the steps Origin, Who, Background, Attributes, Skills, Perks, Kit. Background is cards in the Perk step's grid, one picked: icon and name, the story text in the body colour, then what it gives as a muted line; picking another moves the starting numbers and leaves what was set by hand. A perk card (2026-12-26) has no icon: a small square crop of the perk's scene stands at its left, the name and the muted effect line beside it, the story text below. The card under the pointer puts its `scene` on the stage like an attribute's, with the story text under it. Such an archetype has no kit cards: its Kit step is the shop with its own purchases already bought, and the showcase lists Background, Perks and Money for it as for the custom character. A member the campaign made read-only sees the same cards disabled. |
| Location (hub) | `/play` | full skeleton |
| Map | `/play/map` | full skeleton (2026-12-09): `play_main` the act's map painting whole in 3:2 with the places on it as pins (2026-12-12, were boxed cards): a round pin head at the place's `mapPosition` and a tag under it with the name and the minutes or "you are here" (no picture on the tag: at that size a painting is unreadable); the party's place is the same tag with a primary edge and a larger pin in a ring (2026-12-12: no accent fill, it read as a foreign colour on the chart), an unvisited place a hollow pin, a place with no way to it muted; on a paper world (`controls.log`) the tags are slips of its paper; from the party's pin a dashed line runs to every place it can travel to now; `play_side` first the timed events the party knows about (only those with a `name`; an unnamed one stays a surprise): the hour, the name and the time left ("in 2 h 15 min"), the coming ones first, the time left in the clock's low colour under the low threshold and the whole row in the critical colour under the critical one (05 `controls.clock`), passed ones muted last; then a place card: the place under the pointer or the focus (on the map or in the list), else the party's, with its painting large in 2:1, its name, the minutes and its description, grey while unvisited; under it the places as numbered options (the same travel as a node, the current place marked and not offered) and the timed events |
| Character sheet | `/play/party?who=` | topbar, stage and party strip (2026-12-09, was a grid of all members that scrolled): one member at a time in three panels, who they are (portrait, name, archetype, resources, then the conditions with what they do and how long they last), the attributes and the skills by group with each skill's way to its next point as a thin bar and the points gained today (where skills grow by use), then the perks, gained ones first and the locked ones dimmed with what they still need when a skill or attribute says it (2026-12-15; a perk with no `requirement` comes only from an archetype or a creation pick and is not listed as locked, 2026-12-16), on a small window (the middle panel under 26 rem) attributes and skill groups fall to one column so names stay on one line (2026-12-16), and the inventory as tiles: the three equipment slots (Hand, Ranged weapon, Armour; content model) in one row, an empty one a dashed frame with the slot's name and "nothing" (2026-12-17, after drd-game), then Carried; a picked tile's description and actions at the panel's foot (2026-12-15, was a list of rows with every action on each); the picked item's `scene` (03 `item_scene`, 2026-12-16) takes the portrait's place like an ability's, picking the tile again gives the portrait back; each panel scrolls inside itself; the member is picked on the party strip (its card is framed) or with Left and Right, without `who` it is the first; where the universe has money, the first panel shows the purse under the resource bars |
| Combat | replaces the hub while in combat | full skeleton, the same as the location (2026-12-09): `play_main` the fight as a scene (2026-12-19, after the sister game's combat scene): the head panel names the place and the round, carries the modifiers of the place as chips ("Single candle -10") and the **order row**, one round token per combatant in the order of initiative (a member's portrait in a solid ring, an enemy's head, cut from its figure by the kind's `face`, in a dashed one, the one on turn ringed in the accent, a guarding one in the primary, the fallen pale, a number where a kind stands more than once); under it the **stage**: the painting of the place, darkened toward the floor, with the enemies standing on it as their `enemy` cut-outs (2026-12-30: where the place's painting has them painted in, the stage shows the variant the place takes once the fight is won, so nobody is there twice), every one facing the viewer (03 "Enemies face the viewer"), sized by how many there are (one is the motif at about two thirds of the stage's height, five or more are small); under each figure a **plate** with the name, the health bar with its numbers and one chip for whatever changes the numbers or says the state (acting now, target, armor, flee modifier); the acting character's target glows in the primary and the enemy on turn in the accent; a fallen enemy lies where it stood as its `enemy_fallen` figure in grey (the standing figure pale where the kind has none); a click on a figure aims at it. **Motion** is procedural only, no clip: standing figures breathe (3.2 s, about 1.5 %, phases offset), a figure that took damage flashes and shakes once, one that struck leans in once; `prefers-reduced-motion` turns all of it off; `play_side` the acting character's numbered actions and the fight log; the party is the strip. Initiative and enemy turns (2026-12-19): the order row is the order of initiative, rolled once as the fight starts, and a tag's tooltip says what its owner rolled ("Initiative 13: rolled 6 + 7"); the fight stops on an enemy's turn: its card is framed in the accent, the side shows "<enemy> · their turn" with one numbered option, Continue, and the enemy acts after 1.4 s or on Continue; what it did stays over the stage as one line (attacker, target, weapon, roll against chance, degree, damage) until the next action; Settings, "Combat", "Stop on each enemy turn" turns the wait off and enemies then act at once. Ammunition (2026-12-18): an attack with a weapon that fires rounds says what is loaded ("loaded 5/6") or left ("12 rounds") after its odds and damage; an empty one stays in the list, dimmed, with why ("empty, reload first", "no rounds left"); "Reload: <weapon> · loaded 5/6" with "6 spare · costs the turn" is an action of its own while a reload would put a round in; the fight log adds "5 left" to a shot. On the character sheet the ranged slot tile says "loaded 6/6 · 6 spare", as the next fight will find it; in the starting shop a pack reads "pack of 12" and its count in pieces, and the Kit step warns under the slots about a weapon with no rounds ("Revolver has no rounds and will not fire") until some are bought (U31) |
| Ending | replaces the hub when the scenario ends | centred column: outcome, title, text, next step |
| Settings | `/settings` | `scene-screen` with the wide panel on one of the loaded universe's settings paintings (its title pool when it has none): a heading, Back to the game, Back to the menu, Reset, then the field groups Language, Narrator, Saves; reachable from the title, the world picker and the topbar; opened from the world picker (`?from=worlds`) it is universe-neutral like the picker (neutral palette, the picker painting, no universe name or narrator, Change world instead of Back to the menu; changed 2026-12-07, it used to wear the universe loaded last) |
| Casebook | `/play/case` | on the skeleton of play (2026-12-14): the places visited as cards with the clues known there, beside them "What we know" or the chosen clue's record; icon in the bar, key C (see "The casebook" under Modality) |
| Glossary | `/glossary` | one centred reading column (820 px): eyebrow with the universe, the title, Back to the game, Back to the menu, a search field, a sticky section nav, then the sections Attributes, Skills (grouped), Conditions, Perks, Items; an entry is a surface card with icon, name, a muted meta line and the description with glossary links; `?topic=kind:id` highlights the entry with the primary border; no enemies, no clue items (07) |

### Navigation model

Hub and spokes inside a scenario: Location is the hub; Map and the character sheets are toggle
icons in the topbar and return to the hub by the same icon, the same key or Escape; Combat and Ending take the hub's place when the
engine enters those states and return to it when they end. The world picker, the title,
Creation and Settings are outside play: World picker -> Title (campaign card) -> Creation -> Location is a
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

Confirming (2026-12-13): before an action that cannot be undone the game asks once, in a native
modal dialog over the dimmed screen: deleting a save, saving over a slot that holds one, loading a
save while a game runs, and Begin in character creation when an automatic save would be replaced.
"Discard changes" in character creation (was "Reset", which read as one step back) asks too:
it puts the member back as the archetype gives it and the spent points go with it.
The box has the question as its heading (with the save's name), one line on what is lost, Cancel
and the action's own verb (Delete, Overwrite, Load, Start); a destructive verb is drawn as danger.
Focus starts on Cancel, Escape and a click beside the box mean no, and the game's shortcuts stay
quiet while it is open. Settings keeps its inline "delete all" question.

A choice that is closed (2026-12-13): a greyed option never stands without a reason. Under its
label, in the warning colour, is the author's `unavailableText` when the content has one, else what
the party is short of when the condition comes down to one thing (money with both amounts, a
missing item by name, a skill, attribute or resource with the value needed and the value held),
else "not possible now". The same line is on a locked exit, on a combat ability the actor cannot
pay for, and on the map: one line over the places while a dialogue or event waits for an answer,
"no way there from here" on a place without a route.

A clue is a state of the scene (2026-12-14, study `mocks/ui-clue-scene/`, after drd-game's
conversation as a state of the room): a click on a clue's mark does not fill a small pane beside
the painting, it takes the party to the clue. The clue's close view lies over the location's
painting (the clue's own picture when it has one, else the painting pushed in on the mark),
with the way back in the upper left, the room in small with the clue ringed in the upper right
and the clue's name on a plate at the bottom; the marks are gone. The side pane becomes the
clue in place of the location's description: what it is, then what can be done, and after the
party has worked on it the record of that work, which is the roll at a larger size, the words
of the outcome said once, and one line for each thing that came of it (a goal, an item, a
loss). A try that failed leaves its record and the options under it. Back, the button under the
options or Escape returns the room; the bar, the clock, the log and the exits stay where they
are, the exits pale and off while the clue is open. A dialogue or a fight that a clue starts
keeps the clue's view under the focus panel. A clue already examined opens the same way, from
its greyed mark and from its print under "Found here", and shows the record only; a roll read
back does not swing. "What just happened" stays for what no clue tells: an arrival, an event.

An area of a place (2026-12-15): a part of the room the party can step up to, a desk or a
bookcase, one level deep. Its mark on the painting is the clue's disc with square corners and a
frame for a glyph; stepping up costs no time and decides nothing. A click swaps the painting for the area's view (its own picture, else
the painting pushed in on the mark) with the same way back, the room in small and a plate with
the area's name; the marks on it are the area's own clues, placed on the area's view, and the
side column says what the party sees there and pins what it found there. A clue opened in an
area goes back to the area, and from the area back goes to the room; Escape takes the same two
steps. The exits wait while the party stands at an area, as they do at a clue. The mark greys
once every thing in the area has been looked at and has nothing more to give; an area not yet
gone through never greys, even if it holds only flavour. The casebook lists an area's clues
under the room and names the area in the clue's detail.

Remains (2026-12-19; first the Kingsport cultist): an enemy that falls stays in the room where
it fell, to the end of the scenario, and is something to investigate. Three views, each with a
stand-in so nothing has to be drawn before it works:

1. In the room the fallen figure lies on the painting and is itself the mark (`enemy_fallen`,
   03), about a quarter of the painting wide, with a soft shadow; every one of the fallen lies as a figure of its own, in the place the fight gives it (on the floor of the painting, clear of furniture, the fallen of one fight left to right in the order of the fight's row; 2026-12-30: standing the figures on these places during the fight was tried and dropped, rooms are painted to be looked over and free floor is in corners,
   and smaller the deeper it lies, by the place's `size`), each with what it carried and
   its own clues (2026-12-30, after the sister game, where each lies where it stood; before,
   several of one kind from one fight shared one figure with "×2", which a game saved then still
   shows). Without a drawn figure the standing one lies on its side,
   greyed. The pointer or the focus lights it like a mark; once everything on it has been looked
   at it loses its colour, like any mark with nothing more to give.
2. A click steps up to it exactly as to an area of a place: the close view (`remains_closeup`)
   takes the painting's place, the plate names it ("Cultist's body"), the side tells what the
   party sees, and its clues are the ordinary marks on the close view (a wrist, a pocket). One of
   them is "Search", which hands over what the fallen carried (a kind that carries nothing, a beast,
   has none). Without a close view the
   room's painting is pushed in on the figure. Stepping up costs no time.
3. A clue there opens like any clue; one worth it has a painting of its own (`remains_detail`).
   A clue found by a roll shows that painting only once the roll has found it (`imageWhen:
   found`), so the picture never gives away what the look might miss; until then the close view
   is pushed in on the clue's mark.

What lies on them is theirs: the rounds an enemy did not fire, loaded and carried, lie with its
weapon, so a fight won quickly leaves more of them. An enemy that reloads spends its turn on it;
the line over the stage then reads "<enemy> reloads" in place of a strike. The weapon an enemy fought with is in its loot and is found by
"Search", not handed over as the fight ends. The kind says what it leaves (a body, a wreck,
nothing) and the clues every one of the kind carries; a fight adds clues only its own fallen
carry and says where they lie. Time does not change remains. They are one level deep, like
areas: they lie in the room, never inside another area.

The close view shows the floor the body lies on, and one kind falls in rooms with different
floors (2026-12-30). A kind may therefore carry its close view and its clue paintings once per
floor (`remains.grounds.<key>: { closeup, boundCloseup, clues }`), and a fight names the floor
it is fought on (`enemies[].remains.ground`); a fight that names none, or a floor the kind has
no pictures for, shows the kind's own. A bound captive may have a figure and a close view of
his own (`remains.bound: { image, closeup }`), so that a man tied up does not lie as the dead
one does; without them he shows the body's.

Knocked out (2026-12-30, after the sister game's blows with the flat, its rule A29): in a fight
the acting character's actions carry a switch, "Strike with the flat" (N), off by default and
kept until switched back. On, every attack up close reads "Knock out <enemy> · <weapon>" with the
same odds and the same number, but as harm that knocks out and wounds nobody; an attack that
fires rounds is dimmed with why ("the flat is struck up close"), and so is every attack on an
enemy that cannot be knocked out (a machine, a thing that should not be). The harm is summed
over the whole fight and shown on the enemy's plate as a chip ("flat 3/5": at five, one more
than the health left, it goes down); it changes no roll, and wounds and the flat can be mixed.
An enemy knocked out lies where it stood in its colours, with "knocked out" on its plate, and
counts as defeated. After the fight the card names those knocked out apart from the fallen, and
in the room each lies as a figure in its colours, named "<enemy> · unconscious". Stepping up
shows one mark, "What to do with him", with three options: **Bind** (he stays as a captive,
"<enemy> · bound", who can be looked over and searched like a body), **Finish** (a body) and
**Leave** (the party takes what he carried; he is gone once the party leaves the room). One
nobody decides on comes round and goes with what he carried when the party leaves. Waking, bound
or left, costs him a quarter of the harm the flat did, rounded up: with less health than that he
dies of it, and the mark says so before the choice. After a flight nobody knocked out remains.
Questioning (2026-12-30, first the guard of the salt warehouse): where the fight wrote a
dialogue for its captives (`enemies[].remains.interrogation`), a bound one carries one more
mark, "Question him", which opens that dialogue like any other, once. What he tells is a
shortcut to something the place holds anyway (there: who pays him, which the ledger in the
office also says); nothing a scenario needs may hang on a captive, since the fight can be won
without one.
How it differs from the sister game: there the fates are chosen on the screen after the fight
and an enemy knocked out can be finished during it; here the choice is a mark on the man in the
room (the screen after the fight decides nothing and is not saved), and a fight has no rows, so
"up close" is the weapon, not the place. Enemies do not strike with the flat: a member who
falls is down with a trauma, never dead, so there is nothing to spare.

After the fight (2026-12-19): between a fight and the room stands one short screen, a card on
the dimmed painting of the place: how it ended ("The fight is won", "You got away") and in how
many rounds; who fell, as their figures in grey, those that stay lying framed in the clue colour;
the party, each member with every resource as a bar and number, the down tag and conditions;
what was picked up at once (arrows gathered after a won fight, the loot of an enemy that leaves
nothing); and what stays in the room, with one line saying it can be looked over and searched
there. One numbered option, also Enter, leads back to the room. Nothing is decided on it and it
is not saved: a reload lands in the room. A fight that ends the scenario goes to the ending
instead.

Searching a place (2026-12-16; first in the professor's study, the same day in every Kingsport
place of the example campaign): the party searches a room
by clicking the things in it, and only the clue's view tells what came of it. Every thing in
sight carries the same mark from the start, so the mark never says whether anything is there:
some things only add colour (a globe, a coat), some hold a clue. A thing with a notice roll
rolls when it is first looked at, not when the party enters: a failure tells the plain look
anyone would get, a partial roll tells more and that something is still missed or cannot be
made out, a success finds what it hides (and a thing that only describes is told at once). The
look button shows no odds, so a thing with a roll looks like one without. A thing that came up
short may name what would give one more go (a lantern, a fact learnt elsewhere): its mark stays
lit and the clue's view says what might help until the party has it, then offers the look
again, once. A mark greys when its thing has nothing more for the party: solved, only flavour,
or looked at with no way back; a greyed mark still opens and shows its record. Greying is one
rule for every kind of mark, so a new kind needs one picture, not one per state. A clue that
blocks progress never hides behind a notice roll (the linter warns): its core is found whatever
the dice say, the rolls decide only what comes on top. Every look with a roll writes its own
`missedText`; a thing without one says only that nothing is out of the ordinary.

The casebook (2026-12-14): what the party has solved and what still waits is a screen of its
own on the skeleton of play, `/play/case`, opened and closed like the map by an icon in the bar
and the key C. The main column holds the places the party has been to, in the order it first
came to them, each a card with the place's painting in small, its name, a mark on the place the
party stands in, and the clues it knows of there: a tick and the time for one examined, a
question mark for one that waits, a dashed mark for one only glimpsed. The side column says
"What we know": the words of every clue that gave something, oldest first, each under the day,
the hour and the place. A clue or a finding opens the clue's record in the side column (the
same record the clue shows at its place, the roll standing still); a clue of the room the party
stands in can be gone to from there. Escape lets go of the chosen clue, then leads back to the
room. The casebook never lists a thing with a notice roll before the party has looked at it, and counts nothing, so a place
without clues says only that nothing is known there yet; a mark for "nothing left here" would
be a setting of the universe and is not drawn. The bar icon is a line drawing until the
universes have theirs painted like the other bar icons.

### Trade (decided 2026-12-20)

Trade is a mode of a conversation, not a screen of its own. The merchant's panel stands where
the conversation's panel stood, with the same portrait and name and the label "trade"; the
merchant still speaks: a greeting, and after a deal the line on a deal in its place, until
the party leaves. A conversation option opens it and
"Back to the conversation" returns to the line it was opened from; a counter with nobody to
talk to opens it straight from its clue and leaves to the room.

- **The table** lies over the room's painting, dimmed: the merchant's goods on the left, what
  the party carries on the right, by member. Tiles are the item tiles of the character sheet,
  with the same tooltips.
- **A basket, not single purchases.** A click on a tile puts one piece into the deal, the
  minus on it takes one back. The panel shows what is bought for, what is sold for and what
  the party pays or gets; only that last figure is whole. Prices by the piece may be
  fractions (0,5) and say "/pc" on a stack.
- **A refusal says why, on the tile**: "does not take such things", "not for sale", "sold
  out". The option that strikes the deal names what stops it (the party's money, the
  merchant's purse, the stock).
- **Both purses are in sight** under the table: the party's and the merchant's.
- **Who takes the goods**: the leader, or a member picked on the panel when the party is more
  than one.
- **Keys** as everywhere in play: digits pick the panel's options.

### Responsiveness

| Breakpoint | Width | Layout |
| --- | --- | --- |
| minimum | 1024 | the two columns at 2/3 and 1/3 (the side at least 21 rem), the topbar may wrap its goals to a second line; under 56 rem the columns stack and the page scrolls |
| regular | 1280 | the reference frame |
| wide | 1600 and up | the same proportions; the painting grows with the column until the height stops it |

Below 1024 px the page scrolls horizontally. Stacking the columns and a drawer for the log
are **deferred** (trigger: the first tablet or phone session the author wants to support).

### Density and persistence

One comfortable density, no setting. Persisted outside the save: interface and content
language, narrator settings, odds display preference (all in `SettingsService`). Not
persisted: selected clue or target, scroll positions.

## Machine block

`tokens.yaml -> layout` (zones, breakpoints, min viewport).
