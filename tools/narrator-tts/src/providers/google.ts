import { env, num, settingsSignature, str, type Provider, type VoiceConfig } from './types.js';

/**
 * Google Cloud Text-to-Speech: Chirp 3 HD voices (`model: chirp3-hd`, the
 * default) or Gemini-TTS (`model: gemini-2.5-flash-tts` plus a style `prompt`).
 * Auth: `GOOGLE_TTS_API_KEY`, or `GOOGLE_ACCESS_TOKEN` with `GOOGLE_CLOUD_PROJECT`.
 */
export const google: Provider = {
  id: 'google',
  format: 'mp3',
  check() {
    if (!env('GOOGLE_TTS_API_KEY') && !(env('GOOGLE_ACCESS_TOKEN') && env('GOOGLE_CLOUD_PROJECT'))) {
      throw new Error('set GOOGLE_TTS_API_KEY, or GOOGLE_ACCESS_TOKEN (gcloud auth print-access-token) and GOOGLE_CLOUD_PROJECT');
    }
  },
  signature(config, locale) {
    return `${config.model ?? 'chirp3-hd'}|${voiceName(config, locale)}|${settingsSignature(config)}`;
  },
  async synthesize(text, locale, config) {
    const model = config.model ?? 'chirp3-hd';
    const gemini = model.startsWith('gemini');
    const input: Record<string, unknown> = { text };
    const prompt = str(config['prompt']);
    if (gemini && prompt !== undefined) input['prompt'] = prompt;
    const voice: Record<string, unknown> = { languageCode: locale, name: voiceName(config, locale) };
    if (gemini) voice['modelName'] = model;
    const audioConfig: Record<string, unknown> = { audioEncoding: 'MP3' };
    if (!gemini) audioConfig['speakingRate'] = num(config['speakingRate'], 1);
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const apiKey = env('GOOGLE_TTS_API_KEY');
    if (apiKey !== undefined) headers['x-goog-api-key'] = apiKey;
    else {
      headers['Authorization'] = `Bearer ${env('GOOGLE_ACCESS_TOKEN')}`;
      headers['x-goog-user-project'] = env('GOOGLE_CLOUD_PROJECT') ?? '';
    }
    const res = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize', {
      method: 'POST',
      headers,
      body: JSON.stringify({ input, voice, audioConfig }),
    });
    if (!res.ok) throw new Error(`google: HTTP ${res.status} ${res.statusText}: ${(await res.text()).slice(0, 300)}`);
    const json = (await res.json()) as { audioContent?: string };
    if (!json.audioContent) throw new Error('google: response without audioContent');
    return { data: new Uint8Array(Buffer.from(json.audioContent, 'base64')), format: 'mp3' };
  },
};

/** `Charon` becomes `cs-CZ-Chirp3-HD-Charon` for Chirp; Gemini-TTS takes the bare name; a full name passes through. */
function voiceName(config: VoiceConfig, locale: string): string {
  const voice = str(config.voice) ?? 'Charon';
  const model = config.model ?? 'chirp3-hd';
  if (voice.includes('-') || model.startsWith('gemini')) return voice;
  return `${locale}-Chirp3-HD-${voice}`;
}
