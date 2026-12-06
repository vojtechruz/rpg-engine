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

Hover and focus, 300 ms, maximum 320 px; v1 uses the native `title` on hotspots (the clue
label or the glimpsed text). Pinned tooltips and links between topics (skills, conditions,
items) are **deferred** until a glossary is generated from the universe YAML (trigger: the
first universe with more than ten conditions, or a rules reference request).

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
explanation. Trigger: the glossary above.

## Machine block

`tokens.yaml -> behavior`.
