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

<!-- Pattern catalogue: one entry per pattern with example wording. -->

## Machine block

`tokens.yaml` → `behavior` (durations, delays, limits) and the glossary file name.
