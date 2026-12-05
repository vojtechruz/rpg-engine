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

A line whose content already names an audio path (`audio: audio/hallway-enter.mp3`)
is generated into that path. Otherwise the path is derived from the key and
the language: `audio/<lang>/<key with dashes>.mp3`, relative to the scenario
folder, which is where the app resolves content assets. With `--write-back`
the derived paths are filled into the YAML files (default language only; the
content holds one path per line today) using the `yaml` document model, so
comments and layout survive.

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
| `piper` | `pip install piper-tts` and a downloaded voice; keyless | WAV, converted to MP3 when ffmpeg is on PATH |
| `mock` | nothing | silent WAV, for tests and for trying the pipeline |

Voice settings are a property of the universe: `narrator.tts.<provider>` in
`universe.yaml` holds `voice`, `model` and provider-specific keys (ElevenLabs
`stability`, `similarity_boost`, `style`, `speed`; Google `speakingRate`,
`prompt`; Azure `rate`, `pitch`; Piper `lengthScale`). `--voice` and `--model`
override them for one run. When ffmpeg is available every file is
loudness-normalised (`loudnorm`, mono MP3 at 96 kbps) so lines match;
`--no-normalize` skips that.

## Runtime

The app plays the file a line names and falls back to the browser's speech
synthesis when it is missing (see `apps/game/src/app/narrator`), so content can
ship before its audio exists and a provider outage never blocks play.
