import { env, fetchBytes, settingsSignature, str, type Provider } from './types.js';

/** Azure AI Speech neural voices through SSML. Needs `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION`, and a voice name. */
export const azure: Provider = {
  id: 'azure',
  format: 'mp3',
  check(config) {
    if (!env('AZURE_SPEECH_KEY') || !env('AZURE_SPEECH_REGION')) throw new Error('set AZURE_SPEECH_KEY and AZURE_SPEECH_REGION (e.g. westeurope)');
    if (!str(config.voice)) throw new Error('azure needs a voice name such as cs-CZ-AntoninNeural: set narrator.tts.azure.voice or pass --voice');
  },
  signature(config) {
    return `${config.voice}|${settingsSignature(config)}`;
  },
  async synthesize(text, locale, config) {
    const prosody: string[] = [];
    const rate = str(config['rate']);
    const pitch = str(config['pitch']);
    if (rate !== undefined) prosody.push(`rate="${escapeXml(rate)}"`);
    if (pitch !== undefined) prosody.push(`pitch="${escapeXml(pitch)}"`);
    const inner = prosody.length > 0 ? `<prosody ${prosody.join(' ')}>${escapeXml(text)}</prosody>` : escapeXml(text);
    const ssml =
      `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${escapeXml(locale)}">` +
      `<voice name="${escapeXml(String(config.voice))}">${inner}</voice></speak>`;
    const data = await fetchBytes(
      `https://${env('AZURE_SPEECH_REGION')}.tts.speech.microsoft.com/cognitiveservices/v1`,
      {
        method: 'POST',
        headers: {
          'Ocp-Apim-Subscription-Key': env('AZURE_SPEECH_KEY') ?? '',
          'Content-Type': 'application/ssml+xml',
          'X-Microsoft-OutputFormat': 'audio-24khz-96kbitrate-mono-mp3',
          'User-Agent': 'rpg-engine-narrator',
        },
        body: ssml,
      },
      'azure',
    );
    return { data, format: 'mp3' };
  },
};

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
