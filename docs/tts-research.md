# Text-to-speech research for the narrator voice

Status: research note, December 2026. Companion to spec section 7.5 (Narrator).
Nothing here is implemented yet; the `tools/` generator is a proposal (section 5).

The narrator reads short Czech lines in the spirit of Darkest Dungeon: a deep,
dramatic, slightly weary male voice, unhurried. Audio is generated ahead of time,
one file per narration line, and shipped with the content in a public GitHub
repository. Czech pronunciation quality is the first criterion; style control,
price, licensing and batch-friendliness follow. Prices are list prices read on
2026-12-04 from the providers' own pages unless marked otherwise.

## 1. Comparison

| | ElevenLabs | OpenAI TTS | Azure AI Speech | Google Cloud TTS | Piper (open source) | XTTS v2 (open source) |
|---|---|---|---|---|---|---|
| Czech support | Yes in every current model: Eleven v4 / v4 Turbo (90+ languages), v3 (70+), Multilingual v2 (29), Flash v2.5 (32) [1] | Follows the Whisper language list, which includes Czech; no Czech-native voices, accent quality varies by language [4] | 2 native cs-CZ voices: `cs-CZ-AntoninNeural` (male), `cs-CZ-VlastaNeural` (female), standard tier, no styles [7]; 4 en-US multilingual voices auto-detect Czech: Andrew, Brian (male), Ava, Emma (female) [9] | cs-CZ: `Standard-B` and `Wavenet-B` (both female), all 30 Chirp 3: HD voices (16 male) [11][12]; Gemini-TTS supports cs-CZ in Preview [13] | Yes: `cs_CZ-jirka` (male, low and medium quality) and `cs_CZ-kasandra` [17] | Yes, one of 17 languages; voice comes from a 6 s reference clip [19] |
| Voice count usable for Czech | Any voice in the Voice Library (thousands), plus voice design and cloning. Default voices are announced to expire on 2026-12-31 [3] | 13 voices, all languages; `onyx` and `cedar` are the deep male options [4] | 2 native + 4 multilingual; Dragon HD Omni voices are multilingual but Czech is not listed for them [8] | 2 legacy + 30 Chirp 3: HD + 30 Gemini-TTS voices (same names) [12][13] | 2 | Unlimited (cloning) |
| Style control (deep, dramatic, weary) | `voice_settings`: stability, similarity_boost, style, speed; audio tags in v4 / v3 Conversational; choose or design a voice with that character [2] | Free-text `instructions` on `gpt-4o-mini-tts` only ("deep, weary narrator, unhurried"); `speed` 0.25 to 4 [4][6] | SSML `prosody` rate and pitch on every voice; `mstts:express-as` styles only on voices that have them, the Czech voices have none [9] | Chirp 3: HD: `speaking_rate` 0.25 to 2.0, pause markup (not for cs-CZ), limited SSML; Gemini-TTS: free-text `prompt` per request, the strongest control of the group [12][13] | Speed (`--length-scale`) only; the voice is fixed and fairly flat | Timbre and mood follow the reference clip; good for a specific "dark narrator" sound |
| Price per 1M characters | List $80 (v4, v3, Multilingual v2) or $40 (Turbo / Flash). In practice bought as a plan: Starter $6 = 75k chars, Creator $22 = 275k, Pro $99 = 1.238M (v4/v3/v2 characters); Free = 10k chars [1] | `gpt-4o-mini-tts`: $12 per 1M audio tokens + $0.60 per 1M text tokens, roughly $15 to 20 per 1M characters of Czech (estimate); `tts-1` $15, `tts-1-hd` $30 [5] | Neural (standard): $15; Neural HD shown as not available on the US price page, region dependent; free tier 0.5M chars per month [10] | Standard and WaveNet $4 (4M free per month), Neural2 $16 (1M free), Chirp 3: HD $30 (1M free), Gemini 2.5 Flash TTS $10 per 1M audio tokens + $0.50 per 1M text tokens (25 audio tokens per second, roughly $15 to 20 per 1M characters, estimate), Gemini 2.5 Pro TTS $20 per 1M audio tokens [14] | Free, runs on CPU | Free, GPU recommended |
| Licensing for a public project that ships the audio | Paid plans include a commercial licence, output usable indefinitely. Free plan: non-commercial only and attribution "elevenlabs.io" required [3] | Usage policy requires disclosing to users that the voice is AI-generated [4]; all three TTS models are deprecated, shutdown 2027-01-06, and the replacement is not a `/audio/speech` model [5] | Microsoft requires disclosing the synthetic nature of the voice to users (Code of Conduct, transparency note) [15] | Standard Google Cloud terms; no extra disclosure rule found on the pages read. Gemini-TTS Czech is Preview, so not covered by GA SLAs [13] | Engine GPL-3.0 (only matters if we redistribute the engine, not the audio); voices repo MIT; jirka dataset CC0 [16][17] | Coqui Public Model License: non-commercial use of the model and its outputs only, "no direct or indirect payment" [20]. Risky for a project that might ever take donations |
| Output formats | mp3 22.05 to 44.1 kHz at 32 to 192 kbps, opus 48 kHz, pcm/wav 8 to 48 kHz, ulaw/alaw; mp3 192 kbps needs Creator, 44.1 kHz pcm/wav needs Pro [2] | mp3, opus, aac, flac, wav, pcm (24 kHz) [4] | Many: e.g. `audio-24khz-96kbitrate-mono-mp3`, `ogg-48khz-16bit-mono-opus`, `riff-24khz-16bit-mono-pcm` [9] | MP3, LINEAR16, OGG_OPUS (plus ALAW, MULAW, PCM for Gemini-TTS) [13] | WAV 22.05 kHz; convert with ffmpeg | WAV 24 kHz; convert with ffmpeg |
| Batch generation | REST `POST /v1/text-to-speech/{voice_id}`, key in `xi-api-key`; max 10k chars per request (v4, v2), 5k (v3) [2] | REST `POST /v1/audio/speech`, bearer key; 4096 chars per request [6] | REST `POST https://{region}.tts.speech.microsoft.com/cognitiveservices/v1`, SSML body, key in `Ocp-Apim-Subscription-Key` [9] | REST `POST https://texttospeech.googleapis.com/v1/text:synthesize`, base64 `audioContent` in the response [12] | Local CLI `python -m piper_tts`, deterministic, works offline and in CI [16] | Local CLI `tts`, slow on CPU |

Other open-source models checked and ruled out for Czech: Kokoro (Apache 2.0, no Czech)
[21], Chatterbox Multilingual (MIT, 23 languages without Czech, retired August 2026)
[22], Qwen3-TTS (Apache 2.0, 10 languages without Czech) [23], Fish Speech S2-Pro
("about a hundred languages", Czech unconfirmed, restrictive weight licence) [24].

Observations:

- Native Czech voices exist only at Azure (Antonin) and Piper (jirka). Everything
  else is a multilingual voice speaking Czech, so a listening test is the only way
  to judge the accent.
- ElevenLabs and Google Gemini-TTS are the two with real voice-character control.
  Azure's Czech voices and Piper give pronunciation but a neutral delivery.
- OpenAI's speech endpoint is on a shutdown path (2027-01-06). Not a base for a
  long-lived generator.
- Volume is tiny. The scenario today has three narration lines of about 40
  characters each; even a full campaign with a few hundred lines is well under
  50k characters, so per-character price barely matters. Plan minimums and
  licence terms matter more.

## 2. Listening test

Three identical Czech lines, taken from the `narration.text.cs` fields of the
locations in `content/campaigns/missing-scholar/scenarios/the-missing-scholar/locations/professors-house.yaml`:

1. `Dům dýchá pomalu. Jako něco, co spí.` (hallway)
2. `Kdo odsud odešel, odešel ve spěchu.` (study)
3. `Tady končí dům a začíná něco jiného.` (cellar)

Optional stress line for pronunciation (ř, ů, consonant clusters), from a clue
`text` in the same file: `Znamení Řádu. Profesor o něm psal. Nebo před ním varoval.`

What to listen for: ř and ď/ť/ň, vowel length (dýchá, spěchu), sentence-final
intonation (Czech falls, English-trained voices often rise), pacing of the full
stop inside line 1, and whether the voice sounds deep and tired rather than
cheerful. Rate every provider 1 to 5 on pronunciation, character, naturalness.

Command sketches, one file per line. Keys come from environment variables; line 1
is used throughout. Run from Git Bash or any POSIX shell (`curl`, `jq`, `base64`,
`ffmpeg` on PATH).

ElevenLabs (model `eleven_v3`; try `eleven_v4` and `eleven_multilingual_v2` as well):

```bash
# ELEVENLABS_API_KEY, ELEVENLABS_VOICE_ID (pick a deep male voice from the Voice Library)
curl -s -X POST "https://api.elevenlabs.io/v1/text-to-speech/$ELEVENLABS_VOICE_ID?output_format=mp3_44100_128" \
  -H "xi-api-key: $ELEVENLABS_API_KEY" -H "Content-Type: application/json" \
  -d '{"text":"Dům dýchá pomalu. Jako něco, co spí.","model_id":"eleven_v3",
       "voice_settings":{"stability":0.5,"similarity_boost":0.75,"style":0.3,"speed":0.9}}' \
  -o hallway-enter.elevenlabs.mp3
```

OpenAI (`gpt-4o-mini-tts`, deprecated but still served until 2027-01-06):

```bash
# OPENAI_API_KEY
curl -s https://api.openai.com/v1/audio/speech \
  -H "Authorization: Bearer $OPENAI_API_KEY" -H "Content-Type: application/json" \
  -d '{"model":"gpt-4o-mini-tts","voice":"onyx","input":"Dům dýchá pomalu. Jako něco, co spí.",
       "instructions":"Czech. A deep, dramatic, slightly weary male narrator. Unhurried, short pauses between sentences.",
       "response_format":"mp3","speed":0.9}' \
  -o hallway-enter.openai.mp3
```

Azure AI Speech (native voice; swap in `en-US-AndrewMultilingualNeural` for the multilingual test):

```bash
# AZURE_SPEECH_KEY, AZURE_SPEECH_REGION (e.g. westeurope)
curl -s -X POST "https://$AZURE_SPEECH_REGION.tts.speech.microsoft.com/cognitiveservices/v1" \
  -H "Ocp-Apim-Subscription-Key: $AZURE_SPEECH_KEY" -H "Content-Type: application/ssml+xml" \
  -H "X-Microsoft-OutputFormat: audio-24khz-96kbitrate-mono-mp3" -H "User-Agent: rpg-engine-narrator" \
  --data-binary '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="cs-CZ">
    <voice name="cs-CZ-AntoninNeural"><prosody rate="-10%" pitch="-2st">Dům dýchá pomalu. Jako něco, co spí.</prosody></voice></speak>' \
  -o hallway-enter.azure.mp3
```

Google Cloud TTS, Chirp 3: HD (auth via `gcloud auth print-access-token`; an API key in the `x-goog-api-key` header also works for this API):

```bash
# GOOGLE_CLOUD_PROJECT; gcloud logged in
curl -s -X POST https://texttospeech.googleapis.com/v1/text:synthesize \
  -H "Authorization: Bearer $(gcloud auth print-access-token)" -H "x-goog-user-project: $GOOGLE_CLOUD_PROJECT" \
  -H "Content-Type: application/json" \
  -d '{"input":{"text":"Dům dýchá pomalu. Jako něco, co spí."},
       "voice":{"languageCode":"cs-CZ","name":"cs-CZ-Chirp3-HD-Charon"},
       "audioConfig":{"audioEncoding":"MP3","speakingRate":0.9}}' \
  | jq -r .audioContent | base64 -d > hallway-enter.google-chirp.mp3
```

Google Gemini-TTS variant (Czech is Preview; same endpoint, the `prompt` carries the style):

```bash
  -d '{"input":{"text":"Dům dýchá pomalu. Jako něco, co spí.",
                "prompt":"Czech. Deep, dramatic, slightly weary male narrator of a horror game. Unhurried."},
       "voice":{"languageCode":"cs-CZ","name":"Charon","modelName":"gemini-2.5-flash-tts"},
       "audioConfig":{"audioEncoding":"MP3"}}'
```

Piper (local, free):

```bash
pip install piper-tts
python -m piper_tts.download_voices cs_CZ-jirka-medium
python -m piper_tts -m cs_CZ-jirka-medium --length-scale 1.15 -f hallway-enter.wav -- 'Dům dýchá pomalu. Jako něco, co spí.'
ffmpeg -y -i hallway-enter.wav -codec:a libmp3lame -b:a 96k hallway-enter.piper.mp3
```

XTTS v2 (local, non-commercial licence; for the comparison only):

```bash
pip install coqui-tts
tts --model_name tts_models/multilingual/multi-dataset/xtts_v2 --language_idx cs \
  --speaker_wav ref/deep-narrator.wav --text "Dům dýchá pomalu. Jako něco, co spí." --out_path hallway-enter.xtts.wav
```

## 3. Recommendation

Try first: **ElevenLabs, Eleven v3** (compare with v4 and Multilingual v2 on the
same lines). It is the only provider where Czech is supported in every model and
the voice character can be chosen freely. Start with deep male library voices in
the style of Callum ("intense, dramatic") or Brian ("deep, narrator"), then search
the Voice Library for a Czech-accented or neutral deep narrator; settings around
stability 0.5, style 0.3, speed 0.9. Because default voices are announced to
expire at the end of 2026, pin a Voice Library voice or design one and record
its `voice_id` in the universe config so the generator is reproducible. The
Starter plan ($6 per month, 75k characters, commercial licence) covers the whole
MVP many times over; the Free plan would require attribution and bars commercial
use, so pay for the month in which the audio is generated.

Second candidate: **Google Gemini-TTS** (`gemini-2.5-flash-tts`, voice Charon or
Algenib) because of the per-request style prompt and the price, with
**Chirp 3: HD** for the same voices without a prompt. Czech on Gemini-TTS is
Preview, so judge the accent carefully.

Fallback: **Piper `cs_CZ-jirka-medium`**. Native Czech pronunciation, free,
offline, deterministic, so it can regenerate every missing line in CI without a
key. Its delivery is flat; use it as the guaranteed baseline, not the target. The
browser Web Speech API stays the runtime fallback as implemented today.

Skip: OpenAI (endpoint shutting down, no Czech-native voice), XTTS (licence),
Azure as a first choice (Antonin is correct but plain, no style control; keep it
in the listening test as the Czech-native reference).

## 4. Generator proposal (`tools/narrator-tts`)

A TypeScript CLI workspace under `tools/` (the root `package.json` already lists
`tools/*`), run as `npm run narrator:generate -- --campaign missing-scholar
--lang cs --provider elevenlabs`. It loads the campaign through
`@rpg-engine/content-schema`, walks every node that carries a `narration` object
(later also other narrated fields), resolves the text for the requested language
and derives the file path from the node id and language, for example
`audio/cs/hallway.mp3` for the hallway location, relative to the scenario folder
as the app expects. The `audio` field stays in the content file as today, so the
author sees and can override it; a `--write-back` flag fills in missing fields.
Next to the files it keeps `audio/manifest.json` with, per path, a 16-character
SHA-256 prefix of `provider|model|voice_id|settings|text`, the provider and the
generation date; a line is regenerated only when its hash changes, so editing one
sentence re-bills one sentence. Provider adapters are small `fetch` wrappers over
the REST calls above, reading keys from environment variables, with Piper as the
keyless adapter for CI. Output is mono MP3 around 96 kbps, loudness-normalised
with ffmpeg so lines match; a 4-second line is about 50 KB, so files are
committed to the repository (Git LFS only if a universe grows past a few hundred
MB). The narrator service currently plays one path regardless of language; when
multiple languages ship audio, the path convention above gives it a language
folder to switch on.

## References

1. ElevenLabs API pricing: https://elevenlabs.io/pricing/api
2. ElevenLabs text-to-speech endpoint: https://elevenlabs.io/docs/api-reference/text-to-speech/convert and models: https://elevenlabs.io/docs/overview/models
3. ElevenLabs, publishing generated content: https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform ; default voices expiry: https://help.elevenlabs.io/hc/en-us/articles/26942950589969-What-are-Default-voices ; voice descriptions (third party): https://developer.signalwire.com/voice/tts/elevenlabs
4. OpenAI text-to-speech guide: https://developers.openai.com/api/docs/guides/text-to-speech
5. OpenAI pricing: https://developers.openai.com/api/docs/pricing ; deprecations: https://developers.openai.com/api/docs/deprecations
6. OpenAI create speech: https://developers.openai.com/api/reference/resources/audio/subresources/speech/methods/create
7. Azure Speech language and voice support: https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support?tabs=tts
8. Azure HD voices: https://learn.microsoft.com/en-us/azure/ai-services/speech-service/high-definition-voices
9. Azure REST text to speech: https://learn.microsoft.com/en-us/azure/ai-services/speech-service/rest-text-to-speech ; SSML voice and style: https://learn.microsoft.com/en-us/azure/ai-services/speech-service/speech-synthesis-markup-voice
10. Azure Speech pricing: https://azure.microsoft.com/en-us/pricing/details/speech/
11. Google Cloud TTS voice list: https://docs.cloud.google.com/text-to-speech/docs/list-voices-and-types
12. Google Chirp 3: HD: https://docs.cloud.google.com/text-to-speech/docs/chirp3-hd ; REST quickstart: https://docs.cloud.google.com/text-to-speech/docs/create-audio-text-command-line
13. Google Gemini-TTS: https://docs.cloud.google.com/text-to-speech/docs/gemini-tts
14. Google Cloud TTS pricing: https://cloud.google.com/text-to-speech/pricing
15. Microsoft AI Code of Conduct: https://learn.microsoft.com/en-us/legal/ai-code-of-conduct ; TTS transparency note: https://learn.microsoft.com/en-us/azure/ai-foundry/responsible-ai/speech-service/text-to-speech/transparency-note
16. Piper engine (GPL-3.0): https://github.com/OHF-Voice/piper1-gpl and CLI docs: https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/CLI.md ; archived original: https://github.com/rhasspy/piper
17. Piper Czech voices: https://huggingface.co/rhasspy/piper-voices/tree/main/cs/cs_CZ ; jirka model card: https://huggingface.co/rhasspy/piper-voices/blob/main/cs/cs_CZ/jirka/medium/MODEL_CARD
18. Coqui TTS maintained fork (MPL-2.0 code): https://github.com/idiap/coqui-ai-TTS
19. XTTS v2 model card: https://huggingface.co/coqui/XTTS-v2
20. Coqui Public Model License: https://huggingface.co/coqui/XTTS-v2/blob/main/LICENSE.txt
21. Kokoro: https://github.com/hexgrad/kokoro
22. Chatterbox: https://github.com/resemble-ai/chatterbox
23. Qwen3-TTS: https://github.com/QwenLM/Qwen3-TTS
24. Fish Speech: https://github.com/fishaudio/fish-speech
