# Scenario generator (`tools/scenario-gen`)

A CLI that writes a scenario from a short brief with Claude, validates it
with the same loader the game uses and sends the validation issues back to
the model until the scenario loads. The result lands in the campaign folder
as ordinary YAML; a human edits it like hand-written content.

```
npm run scenario:generate -- --universe lovecraft --campaign missing-scholar \
  --id the-orders-archive --after the-old-harbor --acts 2 --locations 7 --hours 10 \
  --brief "The name the professor whispered leads to the university archive. The Order keeps its ledger there, and the party has one night to copy it before the archive burns."
```

Credentials come from the environment only: `ANTHROPIC_API_KEY`, or the
profile of `ant auth login`. Nothing is read from or written to files.

## How a run goes

1. **Material.** The universe's YAML files, `docs/content-model.md`,
   `schemas/scenario.schema.json`, one finished scenario of the same universe
   as the example (its audio paths stripped), the campaign file and, with
   `--after`, the previous scenario's `scenario.yaml` so the new one can read
   its flags and items. All of it goes into one system prompt that is cached
   across rounds.
2. **First answer.** The model returns a JSON object `{ files: [{ path,
   content }], notes }` through structured output; every file of the scenario.
3. **Validation.** `assembleScenario` parses the files (Zod), checks every
   reference against the universe and runs the lint pass; the generator adds
   its own checks (file paths, the id, the universe, every language present,
   no audio paths).
4. **Repair rounds.** Errors and warnings go back verbatim as the next user
   turn; the model sends only the files that change. Default three rounds
   (`--rounds`). Warnings alone are accepted when the rounds run out unless
   `--strict`.
5. **Writing.** Files go to `content/campaigns/<campaign>/scenarios/<id>/`;
   an existing folder needs `--force`. `--dry-run` validates and writes
   nothing. Each run's transcript, token usage and issues go to
   `tools/scenario-gen/runs/` (ignored by git).

After a run: add the node to `campaign.yaml` (and the branch that leads to
it), `npm run content:validate`, `npm run content:manifest`, and generate the
narrator audio with `npm run narrator:generate -- --provider piper --scenario
<id> --write-back` (then `--lang en`).

## Options

| Option | Meaning |
|---|---|
| `--universe`, `--campaign`, `--id`, `--brief` / `--brief-file` | required |
| `--after <scenario>` | the scenario this one follows; the model is asked to use at least two of its flags or items |
| `--example <scenario>` | the example shown to the model; default: the first scenario folder of the campaign |
| `--acts`, `--locations`, `--hours` | size hints |
| `--provider claude|mock` | `mock` copies the example under the new id, for trying the pipeline without a key |
| `--model`, `--effort` | default `claude-opus-5-5`, effort `high`, adaptive thinking, 64k output tokens, streaming |
| `--rounds`, `--strict`, `--force`, `--dry-run`, `--content` | see above |

## Design notes

- The model never sees a human reader first; the loader is the reviewer.
  Every rule the prompt states is also checked by code, and the checks are
  what the model is corrected with.
- The prompt asks for the design rules of the spec: a blocking clue with at
  least two options, two paths to the first goal, a timed event and a deadline
  with a failure ending, a mandatory and an optional combat, a dialogue with a
  check, endings that set flags for later scenarios, shortcuts for items the
  party carries from the previous scenario.
- Safety refusals fall back to the server's default fallback model
  (`fallbacks: "default"`); a refusal that survives the chain stops the run
  with its category. A `max_tokens` stop stops the run too: ask for a smaller
  scenario.
- The provider interface is small (`system`, turns, a files answer), so a
  scripted provider drives the repair loop in tests without the network.
