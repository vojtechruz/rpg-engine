import { env, fetchBytes, num, settingsSignature, str, type Provider, type VoiceConfig } from './types.js';

/** The models that perform audio tags; the others would read them aloud. */
const TAG_MODELS = new Set(['eleven_v3', 'eleven_v4']);

/** ElevenLabs text-to-speech. Needs `ELEVENLABS_API_KEY`; the voice id comes from the universe or `--voice`. */
export const elevenlabs: Provider = {
  id: 'elevenlabs',
  format: 'mp3',
  check(config) {
    if (!env('ELEVENLABS_API_KEY')) throw new Error('set ELEVENLABS_API_KEY');
    if (!str(config.voice)) throw new Error('elevenlabs needs a voice id: set narrator.tts.elevenlabs.voice in universe.yaml or pass --voice');
  },
  tags(config) {
    return TAG_MODELS.has(config.model ?? 'eleven_v3');
  },
  signature(config) {
    return `${config.model ?? 'eleven_v3'}|${config.voice}|${settingsSignature(config)}`;
  },
  async synthesize(text, locale, config) {
    const body: Record<string, unknown> = {
      text,
      model_id: config.model ?? 'eleven_v3',
      voice_settings: {
        stability: num(config['stability'], 0.5),
        similarity_boost: num(config['similarity_boost'], 0.75),
        style: num(config['style'], 0.3),
        speed: num(config['speed'], 0.9),
      },
    };
    const languageCode = str(config['language_code']) ?? locale.split('-')[0];
    if (languageCode !== undefined && config['sendLanguage'] === true) body['language_code'] = languageCode;
    const data = await fetchBytes(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(String(config.voice))}?output_format=mp3_44100_96`,
      { method: 'POST', headers: { 'xi-api-key': env('ELEVENLABS_API_KEY') ?? '', 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
      'elevenlabs',
    );
    return { data, format: 'mp3' };
  },
};
