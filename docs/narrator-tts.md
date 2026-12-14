# Narrator audio generator

`tools/narrator-tts` produces the narrator's audio files ahead of time, one per
narration line, so the game ships finished voice instead of calling a
text-to-speech service at runtime. The provider comparison that led to the
design is in [tts-research.md](tts-research.md).

```powershell
npm run narrator:generate -- --dry-run
```

```powershell
npm run narrator:generate -- --provider elevenlabs --write-back
```

Every shipped scenario carries recordings in Czech and English made with Piper, a
keyless local engine, so the whole chain works without any account; a
premium voice replaces them by running the same command with another
provider. Piper setup, once per machine (Python 3.10+ on PATH):

```powershell
npm run piper:install
```

```powershell
npm run piper:voices -- cs_CZ-jirka-medium en_US-lessac-medium
```

```powershell
npm run narrator:generate -- --provider piper --write-back
```

```powershell
npm run narrator:generate -- --provider piper --lang en --write-back
```

## What it reads

For every scenario in the content it collects the lines the narrator speaks,
in content order, each with a stable id-based key:

| Key | Source |
|---|---|
| `location/<id>` | `narration` of a location |
| `location/<id>/entry/<degree>` | `entryCheck` outcome texts |
| `clue/<id>/<degree>`, `clue/<id>/<option>/<degree>` | check and choice outcome texts (`narration` field) |
| `act/<id>/intro` | act intro |
| `event/<id>` | timed event text |
| `ending/<id>` | ending text |
| `dialogue/<id>/<node>/<option>/<degree>` | outcome texts of dialogue option checks |
| `…/effects/<n>`, `…/on-enter/<n>` | `narrate` effects wherever effects appear |

NPC lines in dialogues are not the narrator's and are left alone.

## Where the files go

An audio field holds one path (the default language's recording) or a map per
language: `audio: { cs: audio/hallway-enter.mp3, en: audio/en/location-hallway.mp3 }`.
A line whose content already names a path for the language is generated into
that path. Otherwise the path is derived from the key and the language:
`audio/<lang>/<key with dashes>.mp3`, relative to the scenario folder, which
is where the app resolves content assets. With `--write-back` the paths are
filled into the YAML files: a plain path for the default language, and the
first other language turns it into a map. The edit is made on the source text
at the positions the parsed nodes report, so only the added or changed lines
differ; comments, spacing and flow style stay as written. (If such an edit
cannot be verified by re-parsing, the file is re-serialised as a whole and a
warning says so.)

Next to the files, `audio/manifest.json` records for each path the key,
language, provider, text and a hash of provider + voice settings + language +
text. A line is regenerated only when its hash changes or its file is missing,
so editing one sentence re-bills one sentence. `--force` regenerates all,
`--prune` deletes files no line uses any more, `--limit n` caps a run.

## Providers and voices

| Provider | Needs | Output |
|---|---|---|
| `elevenlabs` | `ELEVENLABS_API_KEY`, a voice id | MP3 |
| `google` | `GOOGLE_TTS_API_KEY`, or `GOOGLE_ACCESS_TOKEN` + `GOOGLE_CLOUD_PROJECT` | MP3 (Chirp 3 HD, or Gemini-TTS with `model: gemini-2.5-flash-tts` and a `prompt`) |
| `azure` | `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`, a voice name | MP3 |
| `piper` | `npm run piper:install` (a `.venv` with `piper-tts` under the tool) and `npm run piper:voices -- <voice>` (models in `.piper`); `PIPER_PYTHON` / `PIPER_DATA_DIR` override both; keyless | WAV, converted to MP3 when ffmpeg is on PATH |
| `mock` | nothing | silent WAV, for tests and for trying the pipeline |

Keys are read from the environment or from `.env` in the repository root
(gitignored); a variable already set in the environment wins.

Voice settings are a property of the universe: `narrator.tts.<provider>` in
`universe.yaml` holds `voice`, `model` and provider-specific keys (ElevenLabs
`stability`, `similarity_boost`, `style`, `speed`; Google `speakingRate`,
`prompt`; Azure `rate`, `pitch`; Piper `lengthScale`, `sentenceSilence`; a Piper voice applies only to its own locale, other languages use the built-in default voice). `--voice` and `--model`
override them for one run. When ffmpeg is available every file is
loudness-normalised (`loudnorm`, mono MP3 at 96 kbps) so lines match;
`--no-normalize` skips that.

## Audio tags

A spoken text may carry audio tags: lowercase English words in square
brackets, written where the delivery changes.

```yaml
text: "[sarcastic] Vy že jste vyšetřovatelé? [snorts] To určitě."
```

- The player never sees them: the game shows every text through
  `resolveText`, which removes tags; the generator reads the text as written.
- A tag says how the line sounds (`[nervous]`, `[whispers]`,
  `[trembling voice]`) or is a sound the voice makes (`[laughs]`, `[sighs]`,
  `[snorts]`, `[pause]`). Stage directions (`[grinning]`, `[pacing]`) are not
  performed. Tags are free-form, so `[laughs softly]` works; no hyphens.
- A tag holds until the next one. Short lines give tags little room, so
  generate a few takes of a one-line reply.
- Only ElevenLabs `eleven_v3` and `eleven_v4` perform tags. For every other
  provider and model, and for the browser's speech synthesis, the tags are
  removed before the text is spoken.
- A voice may set `direction`, tags put before every one of its lines:
  `elevenlabs: { voice: "…", direction: "[dramatically] [deep voice]" }`. It
  is part of the generated text, so changing it regenerates the voice's lines
  on a model that performs tags and nothing elsewhere.
- In YAML a value that starts with `[` must be quoted, otherwise it is read
  as a list and the validator reports "expected a text".
- `npm run content:validate` warns about brackets that are not tags (they
  would be shown and read aloud) and about stage directions.

## Runtime

The app plays the recording a line names for the current content language and
falls back to the browser's speech synthesis when there is none or the file is
missing (see `apps/game/src/app/narrator`). A recording in another language is
never played in its place, so content can ship before its audio exists, a
language can gain audio later, and a provider outage never blocks play.
