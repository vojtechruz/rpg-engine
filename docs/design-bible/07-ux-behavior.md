# 07 UX behaviour

How the interface behaves. Each decision names the pattern, when to use it, and the one
place it is implemented.

## Decide

- **Dialogs**: types (confirm, choose, inform, destructive confirm); where the primary and the
  cancel action sit; which action Enter and Escape trigger; whether clicking outside closes;
  stacking limit.
- **Default actions**: how the recommended action is marked; the rule that destructive actions
  are never the default; double confirmation only for irreversible loss.
- **Feedback**: the hierarchy info / success / warning / error; channel for each (toast, inline,
  banner, dialog, log); duration and whether it blocks; where the message log lives; which levels have a sound
  (the sound itself is decided in 11).
- **Input validation**: validate on change, on blur or on submit; how an invalid field looks;
  message wording pattern (what is wrong, what to do); whether invalid state blocks the
  primary action or explains on click.
- **Tooltips**: trigger (hover, focus, long press), delay, max size; **persistent tooltips**
  (pinned on click or key, closable, movable?); **hyperlinks inside tooltips** to other
  topics (rules, items, statuses) and how deep a chain may go; where tooltip content comes
  from (one glossary source).
- **Undo and confirmation**: what can be undone, how long, and what is confirmed instead.
- **Selection model**: single, multi, how selection is shown, what clears it.
- **Empty, loading, error states**: what the player sees and can do.
- **Save and autosave**: when, how it is shown, what a failed save does.
- **Help**: where rules and tutorials live and how they are reached from any screen.

## Prose

### Dialogs

v1 has no dialog component. Decisions that take effect as soon as one is built:

| Type | Use | Primary | Cancel | Enter | Escape |
| --- | --- | --- | --- | --- | --- |
| confirm | overwrite a save slot, leave a scenario with progress since the last manual save | left | right | primary | cancel |
| destructive confirm | delete a saved game, drop an item that blocks progress | left, danger look, names the thing | right | **cancel** | cancel |
| inform | import failed, content issues | Close | none | close | close |

Clicking the backdrop does not close a dialog; stack limit one. Until the component exists the
app ships without confirmations for delete and drop; that is a known gap listed in the README,
not a decision.

### Default and destructive actions

One filled `primary` button per screen or panel: Continue on the menu, Begin in creation, the
next step on the ending screen. Destructive actions (Delete save, Drop) are never primary and
never answer Enter.

### Feedback hierarchy and channels

| Level | Channel | Blocks | Example |
| --- | --- | --- | --- |
| info | log line | no | travel, time passing, a clue resolved |
| success | log line with the `check.success` rule; a resource delta in `positive` | no | check passed, item found, healing |
| warning | muted line on the control itself; log line | no | locked exit with its reason, overload tag in the inventory, option unavailable with its text |
| error | the error bar under the topbar until dismissed; validation text in creation | no | engine refused an action, invalid sheet |
| clock low / critical | the deadline clock and bar change to the roles in `controls.clock` at its thresholds; log line at each threshold | no | an hour of air left, half an hour left |

No toasts: the log in the side column is the message channel and every check is logged with
its breakdown (skill, modifiers, roll, degree). Costs and odds are shown **before** the click,
on the button, so most feedback is confirmation rather than surprise. Which levels get a
sound is each universe's 11.

### Odds and costs on actions

Every action button carries its time cost in minutes and, for a check, its odds in the form
the universe chose (`oddsDisplay`: exact percentage or bands); the player may override the
form in Settings. A check never happens without its odds having been visible.

### Input validation

Character creation validates on every change: the budget lines show points left, invalid
values are refused by the stepper (the button disables), and the Begin button is disabled
while any member has issues, with the issues listed under the panel in `error`. Wording: what
is wrong, what to do. Settings fields cannot be invalid.

### Tooltips

Hover and focus, 300 ms, maximum 320 px. **Rich tooltips, phase 1 (2026-12-07)**: the native
`title` is gone; the engine has one tooltip of its own (`apps/game/src/app/tip/`), a manual
popover in the top layer next to its trigger (above when there is room, else below, kept in
the viewport). A trigger names a **topic**, not a text: `condition`, `perk`, `skill`,
`attribute`, `item`, `enemy` resolve icon, name, kind ("Condition") and description from the
loaded universe, so every screen explains a thing the same way; `text` serves one-off hints.
Behaviour (WCAG 1.4.13): opens after 300 ms of hover or keyboard focus, switching between
triggers while one is open is immediate, the pointer may move onto the tooltip without
closing it (120 ms grace), Escape, scroll and resize close it. A trigger that is not focusable
by itself (a tag, a term) becomes focusable; while its tooltip shows, the trigger is described
by it (`aria-describedby`), except where the tooltip only repeats the trigger's name (the
settings gear). Where it shows: hotspots (label or glimpsed text plus what the state means),
condition and perk tags, skills, attributes and inventory items on the party cards and in
creation, enemy cards and the actor's conditions in combat, the settings gear.

The platform route of Modern Web Guidance (`popover="hint"`, `interestfor`, CSS anchor
positioning) is not used yet: in December 2026 `interestfor` is Chromium only and anchor
positioning is missing in Firefox, so it would take two polyfills with caveats (no implicit
anchors). The directive and the JavaScript placement are one code path in every browser; swap
them for the platform once both are Baseline.

**Phase 2 (2026-12-07): links and pinning.** A description may link to another topic
(`{skill:archive} +10`, content model "Links in descriptions"); in the tooltip the link is an
underlined button in `primary`. Hovering or focusing it opens the linked topic's tooltip after
the same 300 ms, beside the tooltip it came from (right, else left, else above or below) so it
never covers its parent; at most three tooltips stand on each other, the deepest shows names
without links. **Pinning**: a click (or Enter, Space) on a term, a click inside a tooltip, or
following a link pins; a pinned tooltip gets a close button and the `primary` border, becomes a
small non-modal dialog (`role="dialog"`, labelled by its title) and stays when the pointer or
focus leaves. Passing over other triggers does not replace a pinned tooltip. Escape closes
the topmost tooltip and gives focus back to what opened it; a press outside every tooltip
closes them all; scrolling closes the unpinned ones and moves the pinned ones with their
anchors. From the keyboard, Enter on a term pins it and puts focus on its first link (or the
close button), so links can be followed with Tab and Enter. On buttons (hotspots, enemy cards)
the click stays the button's; there a click inside the tooltip pins it.

**Lock and pin (2026-12-09, shared with northward and drd-game).** Three states. *Preview* as
above. *Locked*: resting 1 s (`TIP_LOCK_MS`) on the trigger or in the tooltip locks it; other
triggers no longer replace it and it waits 500 ms (`TIP_LOCK_GRACE_MS`) for the pointer, but it
still closes once the pointer leaves for good (the Paradox lock, without its obligation to
close by hand). *Pinned*: a click on the term, on a link, inside the tooltip or on the pin keeps
it until the close button, Escape or a press outside. Every unpinned tooltip shows the pin top
right (the only way to pin a button's tooltip, and the clear one on touch); a `primary` ring
round it fills while the pointer rests and is full once locked; pinned, the pin becomes the
close button. The pin is mouse only (`tabindex=-1`), the keyboard pins with Enter on the term.
Reduced motion: the ring shows only its end state.
**Only where there is somewhere to go (2026-12-12, shared with northward and drd-game).** The
pin, the lock and pinning belong to tooltips of an entity (its glossary entry) or with a link in
their text. A plain hint has nothing to click: no pin, no ring, resting does not lock it, a click
on its trigger only shows it at once, and it goes on leaving.

**Phase 3 (2026-12-07): the glossary.** `/glossary` lists every topic of the loaded universe
in one reading column: attributes, skills (by skill group, with the base attribute), conditions
(condition or trauma, and how long it lasts), perks, items (kind and weight), each with its
icon and description; descriptions render their links as glossary links that also open the
tooltip. A search folds case and diacritics ("otreseny" finds "Otřesený") and matches names
and descriptions. Left out on purpose: enemies and clue items (they would spoil the story).
`?topic=kind:id` scrolls to that entry, highlights it and focuses it. Reached from the topbar
(Glossary) and from a pinned tooltip of an entity topic ("In the glossary", which closes the
tooltips). Every attribute, skill, skill group, condition, perk, item, enemy and resource of
the three universes now has a description: the mechanics first, as the data gives them, then
one line of flavour; clue items describe only the object.

### Back and Escape (decided 2026-12-07)

Every screen outside play has the same two corners: a round **back arrow** top left (44 px,
the gear's twin) whose label and tooltip name where it leads ("Change world", "Back to the
menu", "Back to the party pick", "Back"), and the **settings gear** top right on the world
picker and the title screen (the title's gear opens the universe's settings, the picker's the
neutral ones). The parent of each screen: world picker none; title menu -> world picker; the
title's party pick and saved games -> the title menu; character creation -> the party pick
with the same choice; settings and glossary -> wherever they were opened from (app history,
the menu when there is none). **Escape is the arrow**, after everything that uses the key
first: an open tooltip closes (and the key stops there), a focused text field or list keeps
it. In play (location, map, party, combat) there is no arrow and Escape only closes things,
so one stray key never leaves the game. The menu lost its Settings and Change world items:
the corners carry them, the panel keeps only game actions (Continue, New campaign, Back to the
game, Saved games). Implementation: `app-screen-nav` (`shell/screen-nav.ts`).

### Undo and confirmation

No undo: a check is final. Confirmation instead for destructive actions (above). The
autosave after every action means a wrong click costs minutes of game time, never progress.

### Selection model

Single selection: one clue on the location image, one target in combat, one kit per member.
Shown by the `active` hotspot or the `selected` card outline; cleared by Escape, by choosing
another, or when the action resolves.

### Empty, loading and error states

Empty: one muted line. Loading: the content loads before the menu enables Continue and New
game; a scenario switch shows "Loading..." on the button. Errors: content validation issues
are listed on the menu and block starting; engine errors go to the error bar; a failed import
reports the reason inline.

### Save and autosave

Autosave after every action into one slot per campaign; the menu offers Continue with the
slot's clock. Manual slots with Save, Load, Delete; Export and Import as JSON files. A save
error is an engine error (error bar). Saving is silent otherwise.

### Help

**Deferred**: no rules reference in v1; the odds and the check breakdown in the log are the
explanation. The glossary (phase 3 above) now covers the topics; a rules reference stays
deferred.

## Machine block

`tokens.yaml -> behavior`.
